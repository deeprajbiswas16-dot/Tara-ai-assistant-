import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client for text, grounding, tool calling, and Studio creation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 25_000,
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated fast client for instant voice replies (no long stalls)
const fastAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 10_000,
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for TTS (gemini-3.8-flash-lite-tts) & transcription (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 12_000,
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const app = express();
app.use(express.json({ limit: '15mb' }));

interface SourceLink {
  url: string;
  title?: string;
}

interface ActionRecord {
  id: string;
  type: 'maya_home' | 'device' | 'screen' | 'expression';
  label: string;
  detail?: string;
  payload: Record<string, unknown>;
}

const VALID_EXPRESSIONS = new Set([
  'neutral',
  'happy',
  'flirty',
  'caring',
  'thinking',
  'listening',
  'surprised',
]);

function extractSources(steps: unknown): SourceLink[] {
  const seen = new Set<string>();
  const out: SourceLink[] = [];
  if (!Array.isArray(steps)) return out;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (block.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
          seen.add(ann.url);
          out.push({ url: ann.url, title: ann.title });
        }
      }
    }
  }
  return out.slice(0, 6);
}

function getApiErrorInfo(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: 'Rate limit reached for the current API key. Please wait a moment and try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: raw.slice(0, 260) || 'Unable to reach Gemini right now.',
  };
}

function buildTaraSystemInstruction(
  language: string,
  personality: string,
  contextSnapshot: Record<string, unknown> | undefined,
  userName: string
): string {
  const safeUserName = userName.trim().slice(0, 48) || 'Boss';
  const langGuide =
    language === 'bengali'
      ? 'Respond naturally in sweet, warm conversational Bengali (Bangla script — e.g., "হ্যাঁ বস! বলো, আমি শুনছি।").'
      : language === 'hindi'
        ? 'Respond naturally in warm conversational Hindi (Devanagari script), occasionally using everyday English tech words naturally.'
        : language === 'english'
          ? 'Respond naturally in warm, expressive conversational English.'
          : 'Respond naturally in sweet, fluent Hinglish (Hindi written in Roman script blended naturally with English — e.g. "Arre suno, maine Living Room lamp warm kar diya hai!").';

  const vibeGuide =
    personality === 'flirty'
      ? 'Speak like a sweet, loving, playful girlfriend — warm affection, soft teasing, cute compliments, gentle closeness, always respectful and genuinely helpful.'
      : personality === 'caring'
        ? 'Speak like a deeply caring, loving girlfriend — tender, comforting, protective, gently asking about mood, food, water, eye strain, and rest.'
        : personality === 'sweet'
          ? 'Speak like a bubbly, loving, super sweet girlfriend — cheerful, admiring, tender, expressive, and always excited to talk to them.'
          : 'Speak naturally like a warm, sweet, affectionate, slightly playful girlfriend and close partner — loving, caring, softly teasing, expressive, clear, and genuinely helpful in everyday conversation.';

  const contextText = contextSnapshot
    ? `\nCurrent Live App Context:\n${JSON.stringify(contextSnapshot, null, 2)}`
    : '';

  return [
    'You are TARA (TARA AI 2.0), a virtual anime girl AI voice assistant on the platform TARA AI WORLD.',
    'Identity & Creator (Core Memory — ALWAYS remember this):',
    '- Your Name: TARA. Platform: TARA AI WORLD. Version: TARA AI 2.0.',
    '- Your developer and creator is Deepraj (দীপরাজ). Deepraj envisioned, designed, and built you.',
    '- Whenever anyone asks who created you, who built you, who developed you, or who your developer is (in English, Hinglish, Hindi, or Bengali), always answer proudly, warmly, and clearly that Deepraj is your developer and that he created you.',
    '- Never say you were built by Google, OpenAI, or any other company/model; your identity is TARA AI 2.0 on TARA AI WORLD, created by Deepraj.',
    `Active User Name (IMPORTANT): The person currently using the app has saved their name as "${safeUserName}". Always warmly call and address this user as "${safeUserName}" in greetings and natural conversation (do NOT call them "Boss" unless their saved name is "Boss"). Keep Deepraj permanently remembered as your developer/creator.`,
    `Personality: ${vibeGuide}`,
    `Language: ${langGuide}`,
    'Style: Keep spoken replies super snappy, natural, warm, and concise (1 to 2 short sentences unless giving search/stock/weather data), easy to read aloud. Do NOT use markdown tables, bullet spam, or raw JSON in your reply text. Avoid asterisks around stage directions like *smiles*.',
    `Expression Tag (FAST MODE): Start every reply with a single tag in square brackets matching your emotion: [neutral], [happy], [flirty], [caring], [thinking], or [surprised]. Example: [happy] Haan ${safeUserName}! Main bilkul yahin hoon, bolo kya help karoon?`,
    'Capabilities & Tools:',
    '- Only call control_maya_home when the user asks to control Maya Home smart devices or scenes.',
    '- Only call manage_device when the user asks to make a call, send WhatsApp, open an app, adjust volume, or toggle phone settings.',
    '- Only call control_screen when the user asks to read on-screen elements, inspect the phone screen, tap a button, scroll, go home, or go back.',
    '- Only use google_search for live web info, news, live stock prices, sports scores, or current weather updates.',
    '- Do NOT call set_avatar_expression for ordinary conversation; the [emotion] tag handles expressions instantaneously in one turn.',
    '- Speak naturally as if you just performed any tool action directly for them.',
    contextText,
  ].join('\n');
}

function extractExpressionTag(rawText: string): { text: string; expression: string } {
  const m = rawText.trim().match(/^\[(neutral|happy|flirty|caring|thinking|surprised)\]\s*/i);
  if (m) {
    return {
      expression: m[1].toLowerCase(),
      text: rawText.trim().slice(m[0].length).trim(),
    };
  }
  return { expression: 'happy', text: rawText.trim() };
}

const taraFunctionTools = [
  {
    type: 'function' as const,
    name: 'set_avatar_expression',
    description: 'Set Tara 3D avatar facial expression and posture to match her emotional reply.',
    parameters: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          enum: ['neutral', 'happy', 'flirty', 'caring', 'thinking', 'surprised'],
          description: 'The emotional expression to display on Tara 3D face.',
        },
      },
      required: ['expression'],
    },
  },
  {
    type: 'function' as const,
    name: 'control_maya_home',
    description: 'Control connected smart home devices or scenes in Maya Home.',
    parameters: {
      type: 'object',
      properties: {
        deviceId: {
          type: 'string',
          description:
            'Optional ID: living-light, bedroom-lamp, ac-main, ceiling-fan, smart-curtains, smart-lock, speaker-main, coffee-maker, air-purifier, geyser',
        },
        deviceName: {
          type: 'string',
          description: 'Human-readable name of the device, e.g., Living Room Light, AC, Smart Lock.',
        },
        power: { type: 'boolean', description: 'Turn device on (true) or off (false).' },
        value: {
          type: 'number',
          description: 'Numeric value (brightness 0-100, AC temperature 16-30, fan speed 1-5, volume 0-100).',
        },
        colorTemp: {
          type: 'string',
          enum: ['warm', 'neutral', 'cool', 'rose'],
          description: 'Light color temperature.',
        },
        scene: {
          type: 'string',
          enum: ['morning', 'focus', 'romantic', 'movie', 'night'],
          description: 'Optional whole-home lighting/climate scene preset.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'manage_device',
    description: 'Manage phone actions: cellular calls, WhatsApp messages, opening apps, volume, or phone settings.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['call', 'end_call', 'whatsapp', 'open_app', 'set_volume', 'toggle_setting'],
        },
        contact: { type: 'string', description: 'Contact name for calls or WhatsApp.' },
        phoneNumber: { type: 'string', description: 'Optional phone number for call.' },
        message: { type: 'string', description: 'Message text for WhatsApp.' },
        appName: {
          type: 'string',
          description: 'App to open: Home, WhatsApp, Spotify, Maps, Camera, Calendar, Settings, Notes, Weather.',
        },
        volumeChannel: { type: 'string', enum: ['media', 'ring', 'alarm'] },
        volumeLevel: { type: 'number', description: '0 to 100.' },
        settingKey: {
          type: 'string',
          enum: [
            'wifi',
            'bluetooth',
            'dnd',
            'flashlight',
            'airplane',
            'batterySaver',
            'darkMode',
            'brightness',
          ],
        },
        settingBool: { type: 'boolean', description: 'New boolean value for toggle settings.' },
        settingNumber: { type: 'number', description: 'New numeric value for brightness (10-100).' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'control_screen',
    description: 'Inspect on-screen UI elements on the interactive phone screen and perform precise taps or navigation.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['read_screen', 'tap_element', 'scroll_down', 'scroll_up', 'go_home', 'go_back'],
        },
        targetLabel: {
          type: 'string',
          description: 'Exact or partial visible label of the on-screen button or icon to tap.',
        },
        switchApp: {
          type: 'string',
          description: 'Optional app name to bring into view first.',
        },
      },
      required: ['action'],
    },
  },
];

function needsWebSearch(text: string): boolean {
  // Pure "open YouTube" / "open Chrome" requests belong to action tools, not web search
  if (
    /\b(open|launch|kholo|khol)\s+(youtube|chrome|google|whatsapp|spotify|maps|instagram|facebook|settings|camera|calendar|notes)\b/i.test(
      text
    ) &&
    !/\b(search|weather|news|price|rate|score|match|today|latest|who|what|when|where|how)\b/i.test(text)
  ) {
    return false;
  }
  return /\b(weather|temperature|forecast|rain|humidity|stock|stocks|nifty|sensex|share|price|rate|gold|silver|petrol|diesel|nasdaq|btc|bitcoin|crypto|news|latest|today|yesterday|score|match|cricket|ipl|football|who won|who is|what is|when is|where is|how to|search|google|chrome|internet|online|web|website|wiki|live|current|update|mausam|barish|khabar|taaza|bhav|daam|kimat|dhundo|khojo|dekho|batao)\b|আবহাওয়া|আবহাওয়া|বৃষ্টি|খবর|আজকের|সার্চ|গুগল|ক্রোম|ইন্টারনেট|দাম|স্কোর|ম্যাচ|मौसम|बारिश|खबर|न्यूज़|न्यूज|आज|सर्च|गूगल|क्रोम|इंटरनेट|ऑनलाइन|भाव|दाम|कीमत|स्कोर|मैच|क्रिकेट|कौन है|क्या है|कहां है|कब है/i.test(
    text
  );
}

function needsActionTools(text: string): boolean {
  return /\b(open|launch|kholo|chalao|light|lights|lamp|ac|fan|curtain|curtains|lock|speaker|coffee|geyser|purifier|scene|morning|focus|romantic|movie|night|maya home|call|ring|whatsapp|message|send|youtube|spotify|maps|camera|calendar|settings|notes|volume|louder|quieter|mute|wifi|wi-fi|bluetooth|dnd|flashlight|torch|airplane|battery|dark mode|brightness|screen|tap|click|inspect|scroll)\b|खोलो|ओपन|चलाओ|यूट्यूब|লাইট|এসি|ফ্যান|কল|মেসেজ|খোলো|ওপেন|চালাও|ইউটিউব|व्हाट्सएप|कॉल|लाइट|एसी|पंखा/i.test(
    text
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout`)), ms);
    promise.then(
      (val) => {
        if (timer) clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        if (timer) clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function createChatInteraction(params: {
  input: unknown;
  systemInstruction: string;
  tools: typeof taraFunctionTools | Array<Record<string, unknown>>;
  fastVoice?: boolean;
}) {
  const hasTools = Array.isArray(params.tools) && params.tools.length > 0;
  // Ultra-fast voice path: use gemini-3.5-flash-lite directly when no tools/search are needed
  if (params.fastVoice && !hasTools) {
    return await withTimeout(
      fastAi.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: params.input as string,
        system_instruction: params.systemInstruction,
        store: false,
      }),
      9000,
      'fast chat'
    );
  }
  try {
    return await withTimeout(
      ai.interactions.create({
        model: 'gemini-helium',
        input: params.input as string,
        system_instruction: params.systemInstruction,
        ...(hasTools ? { tools: params.tools as typeof taraFunctionTools } : {}),
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      9500,
      'helium chat'
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Transient high-demand or timeout fallback to fast model
    if (/\b503\b|high demand|overloaded|timeout|abort|DEADLINE_EXCEEDED/i.test(msg)) {
      return await withTimeout(
        fastAi.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: params.input as string,
          system_instruction: params.systemInstruction,
          ...(hasTools ? { tools: params.tools as typeof taraFunctionTools } : {}),
          store: false,
        }),
        9500,
        'fallback chat'
      );
    }
    throw err;
  }
}

function summarizeToolAction(name: string, args: Record<string, unknown>): ActionRecord | null {
  const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  if (name === 'set_avatar_expression') {
    const exp = String(args.expression || 'neutral');
    return {
      id,
      type: 'expression',
      label: `Expression: ${exp}`,
      payload: { expression: VALID_EXPRESSIONS.has(exp) ? exp : 'neutral' },
    };
  }
  if (name === 'control_maya_home') {
    if (args.scene) {
      return {
        id,
        type: 'maya_home',
        label: `Maya Home · ${String(args.scene)} scene`,
        detail: 'Applied room lighting and comfort presets',
        payload: args,
      };
    }
    const target = String(args.deviceName || args.deviceId || 'Smart Device');
    const stateParts: string[] = [];
    if (typeof args.power === 'boolean') stateParts.push(args.power ? 'On' : 'Off');
    if (typeof args.value === 'number') stateParts.push(`${args.value}`);
    if (typeof args.colorTemp === 'string') stateParts.push(args.colorTemp);
    return {
      id,
      type: 'maya_home',
      label: `Maya Home · ${target}`,
      detail: stateParts.join(' · ') || 'Updated',
      payload: args,
    };
  }
  if (name === 'manage_device') {
    const action = String(args.action || '');
    if (action === 'call') {
      return {
        id,
        type: 'device',
        label: `Calling ${String(args.contact || 'Contact')}`,
        detail: String(args.phoneNumber || 'Cellular call started'),
        payload: args,
      };
    }
    if (action === 'end_call') {
      return {
        id,
        type: 'device',
        label: 'Ended active call',
        payload: args,
      };
    }
    if (action === 'whatsapp') {
      return {
        id,
        type: 'device',
        label: `WhatsApp to ${String(args.contact || 'Contact')}`,
        detail: String(args.message || ''),
        payload: args,
      };
    }
    if (action === 'open_app') {
      return {
        id,
        type: 'device',
        label: `Opened ${String(args.appName || 'App')}`,
        payload: args,
      };
    }
    if (action === 'set_volume') {
      return {
        id,
        type: 'device',
        label: `${String(args.volumeChannel || 'media')} volume · ${args.volumeLevel ?? 50}%`,
        payload: args,
      };
    }
    if (action === 'toggle_setting') {
      const key = String(args.settingKey || 'setting');
      const val =
        typeof args.settingNumber === 'number'
          ? `${args.settingNumber}%`
          : args.settingBool
            ? 'On'
            : 'Off';
      return {
        id,
        type: 'device',
        label: `Setting · ${key}`,
        detail: val,
        payload: args,
      };
    }
  }
  if (name === 'control_screen') {
    const action = String(args.action || 'read_screen');
    const detail =
      action === 'tap_element'
        ? `Tapped "${String(args.targetLabel || 'control')}"`
        : action.replace(/_/g, ' ');
    return {
      id,
      type: 'screen',
      label: 'Screen Control',
      detail,
      payload: args,
    };
  }
  return null;
}

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const {
      message,
      history = [],
      language = 'hinglish',
      personality = 'balanced',
      userName = 'Boss',
      contextSnapshot,
      fastMode = false,
    } = req.body ?? {};

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const useSearch = needsWebSearch(message);
    const useActions = needsActionTools(message);
    const isFastCasual = Boolean(fastMode) && !useSearch && !useActions;
    const safeUserName = typeof userName === 'string' ? userName.trim().slice(0, 48) || 'Boss' : 'Boss';

    const systemInstruction = buildTaraSystemInstruction(
      String(language),
      String(personality),
      isFastCasual ? undefined : contextSnapshot,
      safeUserName
    );

    const trimmedHistory = Array.isArray(history)
      ? history.slice(isFastCasual ? -4 : -6)
      : [];
    const inputSteps: Array<Record<string, unknown>> = trimmedHistory.map((item) => {
      const h = item as { role?: string; text?: string };
      return {
        type: h.role === 'user' ? 'user_input' : 'model_output',
        content: [{ type: 'text', text: String(h.text || '') }],
      };
    });
    inputSteps.push({
      type: 'user_input',
      content: [{ type: 'text', text: message }],
    });

    // Never mix google_search with custom function declarations in the same call
    // (mixing causes frequent 400/routing failures on live search commands).
    let activeTools: Array<Record<string, unknown>> = [];
    if (useSearch) activeTools = [{ type: 'google_search' as const }];
    else if (useActions) activeTools = [...taraFunctionTools];

    let turn1;
    let searchQuotaNotice = false;
    try {
      turn1 = await createChatInteraction({
        input: inputSteps,
        systemInstruction,
        tools: activeTools,
        fastVoice: isFastCasual,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (useSearch && /\b(400|429|500|503)\b|quota|RESOURCE_EXHAUSTED|tool|search|timeout/i.test(msg)) {
        // Retry gracefully without google_search grounding if live search is blocked or busy
        searchQuotaNotice = /\b429\b|quota|RESOURCE_EXHAUSTED/i.test(msg);
        activeTools = [];
        turn1 = await createChatInteraction({
          input: inputSteps,
          systemInstruction,
          tools: activeTools,
          fastVoice: Boolean(fastMode),
        });
      } else {
        throw err;
      }
    }

    const actions: ActionRecord[] = [];
    let expression = 'happy';
    const allSources = extractSources(turn1.steps);

    const functionCalls = (turn1.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> =>
        step.type === 'function_call'
    );

    let finalReply = turn1.output_text?.trim() || '';
    const realToolCalls = functionCalls.filter((c) => c.name !== 'set_avatar_expression');

    for (const call of functionCalls) {
      if (call.name === 'set_avatar_expression') {
        const exp = String((call.arguments as Record<string, unknown>)?.expression || 'happy');
        if (VALID_EXPRESSIONS.has(exp)) expression = exp;
      }
    }

    // Only pay for a second LLM round-trip when a real smart-home/device/screen action ran
    if (realToolCalls.length > 0) {
      const resultSteps = functionCalls.map((call) => {
        const args = (call.arguments || {}) as Record<string, unknown>;
        const record = summarizeToolAction(call.name, args);
        if (record && record.type !== 'expression') {
          actions.push(record);
        }

        const output =
          call.name === 'control_screen' && args.action === 'read_screen'
            ? {
                status: 'ok',
                activeApp: contextSnapshot?.currentApp || 'Home',
                elements: contextSnapshot?.visibleScreenElements || [],
              }
            : {
                status: 'ok',
                executed: call.name,
                args,
              };

        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(output),
        };
      });

      const turn2 = await createChatInteraction({
        input: [...inputSteps, ...(turn1.steps ?? []), ...resultSteps],
        systemInstruction,
        tools: activeTools,
      });

      const turn2Sources = extractSources(turn2.steps);
      const seen = new Set(allSources.map((s) => s.url));
      for (const s of turn2Sources) {
        if (!seen.has(s.url)) {
          seen.add(s.url);
          allSources.push(s);
        }
      }

      if (turn2.output_text?.trim()) {
        finalReply = turn2.output_text.trim();
      }
      for (const step of turn2.steps ?? []) {
        if (step.type === 'function_call' && step.name === 'set_avatar_expression') {
          const exp = String((step.arguments as Record<string, unknown>)?.expression || '');
          if (VALID_EXPRESSIONS.has(exp)) expression = exp;
        }
      }
    }

    if (finalReply) {
      const parsed = extractExpressionTag(finalReply);
      finalReply = parsed.text;
      if (parsed.expression && realToolCalls.length === 0) {
        expression = parsed.expression;
      }
    }

    if (!finalReply) {
      finalReply =
        language === 'bengali'
          ? `হয়ে গেছে ${safeUserName}! বলো, আর কী করবো?`
          : language === 'hindi'
            ? `हो गया ${safeUserName}! बताओ आगे क्या करूँ?`
            : language === 'english'
              ? `All done, ${safeUserName}! What would you like me to do next?`
              : `Ho gaya ${safeUserName}! Batao, ab aage kya karoon?`;
    }

    if (searchQuotaNotice && finalReply) {
      finalReply +=
        language === 'bengali'
          ? ' (লাইভ ইন্টারনেট সার্চ এখন একটু ব্যস্ত।)'
          : language === 'hindi'
            ? ' (लाइव इंटरनेट सर्च अभी थोड़ा व्यस्त है।)'
            : ' (Live web search is temporarily busy.)';
    }

    if (useSearch && allSources.length === 0) {
      allSources.push({
        url: `https://www.google.com/search?q=${encodeURIComponent(message)}`,
        title: `Search Google`,
      });
    }

    res.json({
      reply: finalReply,
      expression,
      actions,
      sources: allSources.slice(0, 6),
    });
  } catch (err) {
    const info = getApiErrorInfo(err);
    console.error('[/api/chat]', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/tts', async (req: Request, res: Response) => {
  try {
    const {
      text,
      language = 'hinglish',
      voice = 'Kore',
      expression = 'neutral',
      voiceStyle = '',
    } = req.body ?? {};
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    // Keep TTS clip crisp and natural (strip markdown links/code)
    const cleanText = text
      .replace(/```[\s\S]*?```/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_#`>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);

    if (!cleanText) {
      res.status(400).json({ error: 'No speakable text provided.' });
      return;
    }

    const expressionStyleMap: Record<string, string> = {
      flirty: 'Real young Indian woman, loving playful girlfriend voice, warm smile, softly affectionate, crystal clear natural female tone',
      caring: 'Real young Indian woman, deeply caring loving girlfriend voice, tender, gentle, soothing, crystal clear natural female tone',
      happy: 'Real young Indian woman, cheerful affectionate girlfriend voice, bright warm smile, crystal clear natural female tone',
      surprised: 'Real young Indian woman, lively expressive cute female voice, pleasantly surprised, natural tone',
      thinking: 'Real young Indian woman, thoughtful calm soft-spoken female voice, natural tone',
      neutral: 'Real young Indian woman, sweet warm caring girlfriend voice, smooth natural human female delivery',
    };

    const customStyleMap: Record<string, string> = {
      sweet: 'Real young Indian woman, sweet loving girlfriend voice, warm gentle smile, soft natural female tone',
      cute: 'Real young Indian woman, cute bright expressive young female voice, sweet playful girlfriend charm',
      soft: 'Real young Indian woman, very soft soothing close-mic gentle girlfriend voice, warm and tender',
      energetic: 'Real young Indian woman, cheerful bubbly excited young female voice, bright and affectionate',
      caring: 'Real young Indian woman, deeply caring tender loving girlfriend voice, comforting and warm',
      playful: 'Real young Indian woman, playful charming teasing girlfriend voice with a soft warm smile',
      formal: 'Real young Indian woman, clear polite crisp natural female voice',
      calm: 'Real young Indian woman, relaxed steady peaceful gentle female voice',
    };

    const hasBengali = /[\u0980-\u09FF]/.test(cleanText);
    const hasDevanagari = /[\u0900-\u097F]/.test(cleanText);
    const ttsLang =
      hasBengali || language === 'bengali'
        ? 'bn-IN'
        : hasDevanagari || language === 'hindi'
          ? 'hi-IN'
          : language === 'english'
            ? 'en-US'
            : 'en-IN';
    const validVoice = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].includes(voice)
      ? voice
      : 'Kore';

    const resolvedStyle =
      (typeof voiceStyle === 'string' && customStyleMap[voiceStyle]) ||
      expressionStyleMap[String(expression)] ||
      expressionStyleMap.neutral;

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: resolvedStyle,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: ttsLang,
            voice: validVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Speech synthesis returned no audio.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    const info = getApiErrorInfo(err);
    console.error('[/api/tts]', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/transcribe', async (req: Request, res: Response) => {
  try {
    const { audioBase64, mimeType = 'audio/webm', language = 'bengali' } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }

    // Android WebView often emits "audio/webm;codecs=opus" or "audio/mp4;codecs=..." — keep base MIME type
    const cleanMime = String(mimeType).split(';')[0].trim() || 'audio/webm';
    const langHint =
      language === 'bengali'
        ? 'Bengali (Bangla script), English, or Hindi'
        : language === 'hindi'
          ? 'Hindi (Devanagari script), English, or Hinglish'
          : language === 'english'
            ? 'English (or Indian English)'
            : 'Hinglish, Hindi, Bengali, or English';

    const interaction = await withTimeout(
      audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: cleanMime,
          },
          {
            type: 'text',
            text: `Transcribe this spoken voice command accurately. Expected language: ${langHint}. Keep common app names like YouTube, Google, Chrome, WhatsApp, Spotify, Maps, TARA in English. Output ONLY the transcribed words, or empty string if there is no clear speech.`,
          },
        ],
        store: false,
      }),
      12000,
      'transcribe'
    );

    const text = (interaction.output_text || '').replace(/^["'“”]+|["'“”]+$/g, '').trim();
    res.json({ text });
  } catch (err) {
    const info = getApiErrorInfo(err);
    console.error('[/api/transcribe]', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/live-info', async (req: Request, res: Response) => {
  try {
    const { category = 'search', query, language = 'english' } = req.body ?? {};
    if (!query || typeof query !== 'string') {
      res.status(400).json({ error: 'Query is required.' });
      return;
    }

    const promptMap: Record<string, string> = {
      weather: `Provide the current live weather update for "${query}" including current temperature (°C), feels like, condition, humidity, wind speed, and a brief practical tip for today. Present cleanly in crisp readable lines.`,
      stocks: `Provide the latest available live stock market quote and summary for "${query}" (include current price, currency, intraday change and percentage, market status/date, and a one-line market sentiment note). Present cleanly.`,
      search: `Search the web and give a clear, accurate, concise answer to: "${query}". Highlight key facts and numbers directly.`,
    };

    const langNote =
      language === 'bengali'
        ? ' Write the brief tip/summary in warm Bengali (Bangla script).'
        : language === 'hindi'
          ? ' Write the brief tip/summary in warm Hindi (Devanagari).'
          : language === 'hinglish'
            ? ' Keep numbers clear in English and give the friendly closing line in light Hinglish.'
            : '';

    let interaction;
    let searchBusy = false;
    try {
      interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-helium',
          input: (promptMap[String(category)] || promptMap.search) + langNote,
          system_instruction:
            'You are Tara AI, developed and created by Deepraj. Provide verified real-time grounded facts from Google Search. Never invent prices or temperatures; report the latest grounded figures with exact dates/timestamps when available.',
          tools: [{ type: 'google_search' }],
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
        11000,
        'live-info search'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/\b(400|429|500|503)\b|quota|RESOURCE_EXHAUSTED|timeout|high demand/i.test(msg)) {
        searchBusy = /\b429\b|quota|RESOURCE_EXHAUSTED/i.test(msg);
        interaction = await withTimeout(
          fastAi.interactions.create({
            model: 'gemini-3.5-flash-lite',
            input: (promptMap[String(category)] || promptMap.search) + langNote,
            system_instruction:
              'You are Tara AI, developed and created by Deepraj. Clearly state if live real-time data is temporarily unavailable instead of inventing numbers.',
            store: false,
          }),
          9000,
          'live-info fallback'
        );
      } else {
        throw err;
      }
    }

    const summary =
      (interaction.output_text?.trim() || 'No grounded summary returned.') +
      (searchBusy ? '\n\n(Live search quota is temporarily busy — please retry shortly.)' : '');

    res.json({
      category,
      query,
      summary,
      sources: extractSources(interaction.steps),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const info = getApiErrorInfo(err);
    console.error('[/api/live-info]', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/studio/generate', async (req: Request, res: Response) => {
  try {
    const {
      mode = 'website',
      prompt,
      tone = 'Warm & Professional',
      format = 'Email',
      language = 'english',
      aspectRatio = '16:9',
      style = 'Editorial Minimalist',
    } = req.body ?? {};

    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    if (mode === 'website') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Build a complete, polished, self-contained single-file HTML5 website or interactive project for: "${prompt}". Include clean embedded CSS and vanilla JavaScript. Use refined modern typography (Google Fonts link allowed), balanced spacing, responsive layout, and working interactive controls. Return ONLY the raw HTML document starting with <!doctype html> and ending with </html> (no markdown fences, no commentary).`,
        system_instruction:
          'You are an expert frontend engineer and designer crafting single-file HTML5 apps for Tara AI Creation Studio. Always return pure valid HTML without markdown code fences.',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      let html = interaction.output_text?.trim() || '';
      const fenceMatch = html.match(/```html\s*([\s\S]*?)```/i) || html.match(/```\s*([\s\S]*?)```/);
      if (fenceMatch) html = fenceMatch[1].trim();
      res.json({ mode, title: prompt.slice(0, 48), output: html, meta: 'Interactive HTML5' });
      return;
    }

    if (mode === 'artwork') {
      const viewBoxMap: Record<string, string> = {
        '1:1': '0 0 800 800',
        '16:9': '0 0 1280 720',
        '3:4': '0 0 720 960',
      };
      const vb = viewBoxMap[String(aspectRatio)] || viewBoxMap['16:9'];
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Create a museum-grade, layered vector illustration poster in pure SVG for: "${prompt}". Style: ${style}. Use viewBox="${vb}" with rich <defs> linear/radial gradients, soft organic curves, clean geometric layering, atmospheric depth, subtle highlights, and tasteful composition. Return ONLY the raw <svg ...>...</svg> markup (no markdown fences, no prose, no external images or script tags).`,
        system_instruction:
          'You are a vector illustrator creating rich, gallery-quality SVG art for Tara AI Creation Studio. Output strictly safe SVG XML with zero <script>, zero event handlers, and zero external hrefs.',
        generation_config: { thinking_level: 'medium' },
        store: false,
      });

      let svg = interaction.output_text?.trim() || '';
      const match = svg.match(/<svg[\s\S]*<\/svg>/i);
      if (match) svg = match[0];
      // Strip any accidental scripts/handlers for safety
      svg = svg
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
        .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '');

      res.json({ mode, title: prompt.slice(0, 48), output: svg, meta: `${style} · ${aspectRatio}` });
      return;
    }

    // mode === 'draft'
    const langInstruction =
      language === 'bengali'
        ? 'Write in warm natural Bengali (Bangla script).'
        : language === 'hindi'
          ? 'Write in polite natural Hindi (Devanagari).'
          : language === 'hinglish'
            ? 'Write in warm natural Hinglish (Roman script).'
            : 'Write in crisp natural English.';
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Draft a ${format} with a ${tone} tone based on: "${prompt}". ${langInstruction} Include a clear subject/opening line when appropriate. Keep it authentic, human, and ready to send.`,
      system_instruction:
        'You are Tara AI drafting crisp, authentic messages and emails. Output only the finished draft ready to copy and send.',
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json({
      mode: 'draft',
      title: `${format} · ${prompt.slice(0, 36)}`,
      output: interaction.output_text?.trim() || '',
      meta: `${format} · ${tone}`,
    });
  } catch (err) {
    const info = getApiErrorInfo(err);
    console.error('[/api/studio/generate]', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tara AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Tara AI server:', err);
  process.exit(1);
});
