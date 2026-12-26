import type {
  AnimeCharacterId,
  AppTab,
  CitationSource,
  GlowColorMode,
  LanguageMode,
  MayaScene,
  PhoneSettings,
  ToolActionEvent,
} from '../types';

export interface CommandTelemetrySnapshot {
  time: string;
  date: string;
  online: boolean;
  batteryLabel: string;
  batteryCharging: boolean;
  ramLabel: string;
  locationLabel: string;
}

export interface LocalCommandContext {
  userName: string;
  language: LanguageMode;
  telemetry: CommandTelemetrySnapshot;
  phoneSettings: PhoneSettings;
  glowLightOn: boolean;
  voiceEnabled: boolean;
}

export interface LocalCommandResult {
  handled: boolean;
  reply: string;
  expression?: 'happy' | 'caring' | 'neutral' | 'surprised' | 'thinking';
  animState?: 'GREETING' | 'HAPPY' | 'GOODBYE' | 'IDLE';
  sources?: CitationSource[];
  actions?: ToolActionEvent[];
  openTab?: AppTab;
  openAppName?: string;
  autoOpenUrl?: string;
  setGlowLight?: boolean;
  setGlowColor?: GlowColorMode;
  setCharacter?: AnimeCharacterId;
  setLanguage?: LanguageMode;
  setVoiceEnabled?: boolean;
  phonePatch?: Partial<PhoneSettings>;
  mayaScene?: MayaScene;
  mayaDevicePatch?: { id: string; power?: boolean; value?: number };
  startCallContact?: string;
  whatsAppDraft?: { contact: string; message: string };
  refreshLocation?: boolean;
  stopAll?: boolean;
  /** True if we should ALSO call the AI server (e.g. live search question) while keeping our direct link */
  continueToAI?: boolean;
  /** Direct search/open links to merge if continuing to AI */
  extraSources?: CitationSource[];
}

interface AppLinkSpec {
  name: string;
  patterns: RegExp[];
  baseUrl: string;
  searchUrl?: (q: string) => string;
  isNativeMockApp?: boolean;
}

const APP_LINKS: AppLinkSpec[] = [
  {
    name: 'YouTube',
    patterns: [/\byoutube\b/i, /\byou\s*tube\b/i, /\byt\b/i, /यूट्यूब|यू\s*ट्यूब/, /ইউটিউব/],
    baseUrl: 'https://www.youtube.com',
    searchUrl: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  },
  {
    name: 'Spotify',
    patterns: [/\bspotify\b/i, /स्पॉटिफाई|स्पोटिफाई/, /স্পটিফাই/],
    baseUrl: 'https://open.spotify.com',
    searchUrl: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
    isNativeMockApp: true,
  },
  {
    name: 'Instagram',
    patterns: [/\binstagram\b/i, /\binsta\b/i, /इंस्टाग्राम|इंस्टा/, /ইনস্টাগ্রাম|ইন্সটাগ্রাম/],
    baseUrl: 'https://www.instagram.com',
  },
  {
    name: 'Facebook',
    patterns: [/\bfacebook\b/i, /\bfb\b/i, /फेसबुक/, /ফেসবুক/],
    baseUrl: 'https://www.facebook.com',
  },
  {
    name: 'WhatsApp',
    patterns: [/\bwhatsapp\b/i, /\bwhats\s*app\b/i, /व्हाट्सएप|व्हाट्सऐप/, /হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ/],
    baseUrl: 'https://web.whatsapp.com',
    isNativeMockApp: true,
  },
  {
    name: 'Google Maps',
    patterns: [/\bgoogle\s*maps?\b/i, /\bmaps\b/i, /मैप्स|गूगल\s*मैप/, /ম্যাপ|গুগল\s*ম্যাপ/],
    baseUrl: 'https://www.google.com/maps',
    searchUrl: (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
    isNativeMockApp: true,
  },
  {
    name: 'Gmail',
    patterns: [/\bgmail\b/i, /\bemail\b/i, /\bmail\b/i, /जीमेल|ईमेल/, /জিমেইল|ইমেইল/],
    baseUrl: 'https://mail.google.com',
  },
  {
    name: 'Telegram',
    patterns: [/\btelegram\b/i, /टेलीग्राम/, /টেলিগ্রাম/],
    baseUrl: 'https://web.telegram.org',
  },
  {
    name: 'X (Twitter)',
    patterns: [/\btwitter\b/i, /\bx\.com\b/i, /ट्विटर/, /টুইটার/],
    baseUrl: 'https://x.com',
  },
  {
    name: 'Google News',
    patterns: [/\bgoogle\s*news\b/i, /गूगल\s*न्यूज़|गूगल\s*न्यूज/, /গুগল\s*নিউজ/],
    baseUrl: 'https://news.google.com',
  },
  {
    name: 'Play Store',
    patterns: [/\bplay\s*store\b/i, /प्ले\s*स्टोर/, /প্লে\s*স্টোর/],
    baseUrl: 'https://play.google.com/store',
  },
  {
    name: 'Wikipedia',
    patterns: [/\bwikipedia\b/i, /\bwiki\b/i, /विकिपीडिया/, /উইকিপিডিয়া|উইকিপিডিয়া/],
    baseUrl: 'https://en.wikipedia.org',
    searchUrl: (q) => `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}`,
  },
  {
    name: 'Translate',
    patterns: [/\bgoogle\s*translate\b/i, /\btranslate\b/i, /ट्रांसलेट/, /ট্রান্সলেট/],
    baseUrl: 'https://translate.google.com',
    searchUrl: (q) => `https://translate.google.com/?sl=auto&tl=en&text=${encodeURIComponent(q)}`,
  },
  {
    name: 'Amazon',
    patterns: [/\bamazon\b/i, /अमेज़न|अमेजन/, /অ্যামাজন/],
    baseUrl: 'https://www.amazon.in',
    searchUrl: (q) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}`,
  },
  {
    name: 'Flipkart',
    patterns: [/\bflipkart\b/i, /फ्लिपकार्ट/, /ফ্লিপকার্ট/],
    baseUrl: 'https://www.flipkart.com',
    searchUrl: (q) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: 'Netflix',
    patterns: [/\bnetflix\b/i, /नेटफ्लिक्स/, /নেটফ্লিক্স/],
    baseUrl: 'https://www.netflix.com',
  },
  {
    name: 'GitHub',
    patterns: [/\bgithub\b/i, /गिटहब/, /গিটহাব/],
    baseUrl: 'https://github.com',
  },
  {
    name: 'Calculator',
    patterns: [/\bcalculator\b/i, /\bcalc\b/i, /कैलकुलेटर/, /ক্যালকুলেটর/],
    baseUrl: 'https://www.google.com/search?q=calculator',
  },
  {
    name: 'Chrome',
    patterns: [/\bchrome\b/i, /\bgoogle\b/i, /\bbrowser\b/i, /\binternet\b/i, /क्रोम|गूगल|ब्राउज़र|इंटरनेट/, /ক্রোম|গুগল|ব্রাউজার|ইন্টারনেট/],
    baseUrl: 'https://www.google.com',
    searchUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
];

function langBucket(raw: string, language: LanguageMode): 'bn' | 'hi' | 'en' | 'hinglish' {
  if (/[\u0980-\u09FF]/.test(raw) || language === 'bengali') return 'bn';
  if (/[\u0900-\u097F]/.test(raw) || language === 'hindi') return 'hi';
  if (language === 'english') return 'en';
  return 'hinglish';
}

function callNameFor(userName: string, bucket: 'bn' | 'hi' | 'en' | 'hinglish'): string {
  const clean = userName.trim() || 'Boss';
  if (clean.toLowerCase() === 'boss') {
    if (bucket === 'bn') return 'বস';
    if (bucket === 'hi') return 'बॉस';
  }
  return clean;
}

function pickLocalized(
  bucket: 'bn' | 'hi' | 'en' | 'hinglish',
  opts: { bn: string; hi: string; en: string; hinglish: string }
): string {
  return opts[bucket];
}

const OPEN_VERB_RE =
  /\b(open|launch|start|go to|kholo|khol|khul|kholna|khol do|chalao|chala|chalu|lagao|dikhao|khule dao)\b|खोलो|खोल|ओपन|चलाओ|शुरू|लाओ|খোলো|খুলে দাও|ওপেন|চালাও|শুরু/i;

const SEARCH_VERB_RE =
  /\b(search|find|lookup|look up|play|bajao|sunao|dhundo|khojo|google karo|chrome me|youtube pe|youtube par|internet pe|internet par)\b|सर्च|खोजो|ढूंढो|चलाओ|बजाओ|सुनाओ|সার্চ|খোঁজো|চালাও|বাজাও|শোনাও/i;

const TURN_ON_RE = /\b(on|enable|activate|jalao|chalu|start|lagao|jalo)\b|ऑन|चालू|जलाओ|অন|জ্বালাও/i;
const TURN_OFF_RE = /\b(off|disable|band|bujhao|stop|close|hato|bon?dho)\b|ऑफ|बंद|ऑफ़|অফ|বন্ধ/i;

function extractSearchQuery(raw: string): string {
  let q = raw
    // Remove leading wake words / fillers
    .replace(/^(?:hello|hey|hi|ok|okay|tara|please|plz|zara|ek kaam karo)\s+/gi, '')
    // Remove platform words
    .replace(
      /\b(?:on|in|me|mein|par|pe|for|about|from|to|the)?\s*(?:youtube|yt|google|chrome|spotify|maps|google maps|wikipedia|wiki|amazon|flipkart|browser|internet|translate)\s*(?:me|mein|par|pe|te|e|per|on|in|se)?\b/gi,
      ' '
    )
    .replace(
      /(?:यूट्यूब|यू\s*ट्यूब|गूगल|क्रोम|स्पॉटिफाई|मैप्स|विकिपीडिया|अमेज़न|अमेजन|फ्लिपकार्ट|इंटरनेट|ब्राउज़र|ट्रांसलेट)\s*(?:पर|में|पे|से|को|का)?/g,
      ' '
    )
    .replace(
      /(?:ইউটিউব|গুগল|ক্রোম|স্পটিফাই|ম্যাপ|উইকিপিডিয়া|উইকিপিডিয়া|অ্যামাজন|ফ্লিপকার্ট|ইন্টারনেট|ব্রাউজার|ট্রান্সলেট)(?:ে|এ|তে|র|এর)?/g,
      ' '
    )
    // Remove action verbs & polite fillers
    .replace(
      /\b(?:open|launch|start|search|find|lookup|look up|play|stream|watch|show|tell|give|me|please|plz|karo|kar|kardo|kijiye|koro|kore dao|kholo|khol|khule dao|chalao|chala|bajao|sunao|dhundo|khojo|dekho|batao|song|video|music)\b/gi,
      ' '
    )
    .replace(
      /(?:ओपन|खोलो|खोल|सर्च|खोजो|ढूंढो|चलाओ|बजाओ|सुनाओ|दिखाओ|बताओ|देखो|करो|कर दो|कीजिए|प्लीज|गाना|वीडियो)/g,
      ' '
    )
    .replace(/(?:ওপেন|খোলো|খুলে দাও|সার্চ|খোঁজো|চালাও|বাজাও|শোনাও|দেখাও|বলো|করো|করে দাও|প্লিজ|গান|ভিডিও)/g, ' ')
    .replace(/[?,।!]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Preserve song/video context slightly better if user asked specifically for a song/video
  if (q && /\b(song|songs|gaana|gana|গান|गाना)\b/i.test(raw) && !/\b(song|gaana|gana|গান|गाना)\b/i.test(q)) {
    q = `${q} song`;
  }
  return q;
}

function makeActionId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function extractDirectWebsite(raw: string): { host: string; url: string } | null {
  const match = raw.match(/\b((?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|org|net|io|co|ai|tv|edu|gov))\b/i);
  if (!match) return null;
  const candidate = match[1].toLowerCase();
  const full = candidate.startsWith('http') ? candidate : `https://${candidate}`;
  try {
    const parsed = new URL(full);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return { host: parsed.hostname.replace(/^www\./, ''), url: parsed.toString().replace(/^http:/, 'https:') };
  } catch {
    return null;
  }
}

export function isWebQuestion(text: string): boolean {
  return /\b(weather|temperature|forecast|rain|humidity|stock|stocks|nifty|sensex|share|price|rate|gold|silver|petrol|diesel|btc|bitcoin|crypto|news|latest|today|yesterday|score|match|cricket|ipl|football|who won|who is|what is|when is|where is|how to|why is|mausam|barish|khabar|taaza|bhav|daam|kimat)\b|আবহাওয়া|আবহাওয়া|বৃষ্টি|খবর|আজকের|দাম|স্কোর|ম্যাচ|मौसम|बारिश|खबर|न्यूज़|न्यूज|आज का|आज की|भाव|दाम|कीमत|स्कोर|मैच|क्रिकेट|कौन है|क्या है|कहां है|कब है/i.test(
    text
  );
}

export function executeLocalCommand(
  cleanText: string,
  rawText: string,
  ctx: LocalCommandContext
): LocalCommandResult {
  const text = cleanText.trim();
  const lower = text.toLowerCase();
  const bucket = langBucket(rawText, ctx.language);
  const name = callNameFor(ctx.userName, bucket);

  // 1. Live Date
  if (
    /\b(today'?s date|what date|what day is it|aaj ki tarikh|tarikh kya|date kya|aaj kon din|kon tarikh)\b/i.test(lower) ||
    /आज की तारीख|तारीख क्या|आज कौन सा दिन|আজকের তারিখ|কত তারিখ|আজ কী বার/.test(text)
  ) {
    return {
      handled: true,
      expression: 'happy',
      animState: 'HAPPY',
      reply: pickLocalized(bucket, {
        bn: `হ্যাঁ ${name}! আজ ${ctx.telemetry.date}।`,
        hi: `हाँ ${name}! आज ${ctx.telemetry.date} है।`,
        en: `Yes ${name}! Today is ${ctx.telemetry.date}.`,
        hinglish: `Haan ${name}! Aaj ${ctx.telemetry.date} hai.`,
      }),
    };
  }

  // 2. Live Battery
  if (
    /\b(battery|charging|charge kitna|battery percentage|battery level|battery koto)\b/i.test(lower) ||
    /बैटरी|चार्ज कितना|ব্যাটারি|চার্জ কত/.test(text)
  ) {
    const bat = ctx.telemetry.batteryLabel;
    const chg = ctx.telemetry.batteryCharging;
    const unavailable = bat === 'N/A';
    return {
      handled: true,
      expression: 'happy',
      animState: 'HAPPY',
      reply: unavailable
        ? pickLocalized(bucket, {
            bn: `${name}, এই ব্রাউজারে ব্যাটারি পার্সেন্টেজ দেখা যাচ্ছে না।`,
            hi: `${name}, इस ब्राउज़र में बैटरी प्रतिशत उपलब्ध नहीं है।`,
            en: `${name}, your browser doesn't share battery percentage right now.`,
            hinglish: `${name}, is browser me battery percentage available nahi hai.`,
          })
        : pickLocalized(bucket, {
            bn: `${name}, এখন ব্যাটারি ${bat}${chg ? ' (চার্জ হচ্ছে)' : ''}।`,
            hi: `${name}, अभी बैटरी ${bat} है${chg ? ' और चार्ज हो रही है' : ''}।`,
            en: `${name}, battery is at ${bat}${chg ? ' and charging' : ''}.`,
            hinglish: `${name}, abhi battery ${bat} hai${chg ? ' aur charging ho rahi hai' : ''}.`,
          }),
    };
  }

  // 3. Live RAM / Memory
  if (/\b(ram|memory|ram kitni|ram usage|ram koto)\b/i.test(lower) || /रैम|मेमोरी|র‍্যাম|র্যাম/.test(text)) {
    return {
      handled: true,
      expression: 'neutral',
      reply: pickLocalized(bucket, {
        bn: `${name}, এখন মেমোরি ${ctx.telemetry.ramLabel}।`,
        hi: `${name}, अभी मेमोरी ${ctx.telemetry.ramLabel} है।`,
        en: `${name}, current memory status is ${ctx.telemetry.ramLabel}.`,
        hinglish: `${name}, abhi memory ${ctx.telemetry.ramLabel} hai.`,
      }),
    };
  }

  // 4. Live Location
  if (
    /\b(my location|where am i|current location|meri location|amar location|location batao|location dekhao)\b/i.test(lower) ||
    /मेरी लोकेशन|लोकेशन क्या|আমার লোকেশন|কোথায় আছি/.test(text)
  ) {
    return {
      handled: true,
      expression: 'happy',
      refreshLocation: true,
      reply: pickLocalized(bucket, {
        bn: `${name}, তোমার লোকেশন এখন ${ctx.telemetry.locationLabel}। আপডেট করছি!`,
        hi: `${name}, आपकी लोकेशन अभी ${ctx.telemetry.locationLabel} है। रिफ्रेश कर रही हूँ!`,
        en: `${name}, your location shows ${ctx.telemetry.locationLabel}. Refreshing now!`,
        hinglish: `${name}, tumhari location abhi ${ctx.telemetry.locationLabel} hai. Refresh kar rahi hoon!`,
      }),
    };
  }

  // 5. Internet / Online Status check
  if (
    /\b(internet check|check internet|am i online|internet status|net chal raha|internet on hai|net ache)\b/i.test(lower) ||
    /इंटरनेट चेक|नेट चल रहा|ইন্টারনেট আছে|নেট চলছে/.test(text)
  ) {
    return {
      handled: true,
      expression: ctx.telemetry.online ? 'happy' : 'caring',
      sources: ctx.telemetry.online
        ? [{ url: 'https://www.google.com', title: 'Open Google' }]
        : undefined,
      reply: ctx.telemetry.online
        ? pickLocalized(bucket, {
            bn: `হ্যাঁ ${name}, ইন্টারনেট অনলাইন আছে! Google বা YouTube খুলতে বলো।`,
            hi: `हाँ ${name}, इंटरनेट ऑनलाइन है! आप YouTube या Google खोलने या कुछ भी सर्च करने को कह सकते हैं।`,
            en: `Yes ${name}, you are online! Ask me to open YouTube, search Google, or check live news.`,
            hinglish: `Haan ${name}, internet online hai! YouTube open karo ya Google par kuch bhi search karne ko bolo.`,
          })
        : pickLocalized(bucket, {
            bn: `${name}, এখন ডিভাইস অফলাইন দেখাচ্ছে। Wi-Fi বা মোবাইল ডেটা চেক করো।`,
            hi: `${name}, अभी डिवाइस ऑफलाइन दिख रहा है। कृपया Wi-Fi या मोबाइल डेटा चालू करें।`,
            en: `${name}, your device looks offline right now. Please check Wi-Fi or mobile data.`,
            hinglish: `${name}, abhi device offline lag raha hai. Wi-Fi ya mobile data check karo.`,
          }),
    };
  }

  // 6. Stop / Mute / Unmute Voice
  if (/\b(mute|unmute|awaz band|aawaz band|chup ho jao|voice off|voice on)\b/i.test(lower) || /म्यूट|अनम्यूट|आवाज़ बंद|आवाज़ चालू|মিউট|আনমিউট/.test(text)) {
    const wantsOff = /\b(mute|band|chup|off)\b/i.test(lower) || /म्यूट|बंद|মিউট/.test(text);
    const wantsOn = /\b(unmute|on|chalu)\b/i.test(lower) || /अनम्यूट|चालू|আনমিউট/.test(text);
    if (wantsOff || wantsOn) {
      const nextVoice = wantsOn && !wantsOff ? true : false;
      return {
        handled: true,
        setVoiceEnabled: nextVoice,
        expression: nextVoice ? 'happy' : 'neutral',
        reply: nextVoice
          ? pickLocalized(bucket, {
              bn: `হ্যাঁ ${name}, আমার ভয়েস আবার অন করেছি!`,
              hi: `हाँ ${name}, मेरी आवाज़ फिर से चालू हो गई है!`,
              en: `Voice is back on, ${name}!`,
              hinglish: `Haan ${name}, voice phir se on ho gayi hai!`,
            })
          : pickLocalized(bucket, {
              bn: `ঠিক আছে ${name}, ভয়েস মিউট করলাম।`,
              hi: `ठीक है ${name}, आवाज़ म्यूट कर दी है।`,
              en: `Okay ${name}, voice muted.`,
              hinglish: `Theek hai ${name}, voice mute kar di hai.`,
            }),
      };
    }
  }

  // 7. Stage Glow Light / Glow Colors
  if (
    /\b(stage light|glow light|background light|ring light|neon light|light)\b/i.test(lower) &&
    !/\b(living|room|bedroom|lamp|maya)\b/i.test(lower)
  ) {
    const colorMap: Array<[RegExp, GlowColorMode, string]> = [
      [/\b(rose|pink|red|lal|gulabi)\b|गुलाबी|लाल|গোলাপি|লাল/i, 'rose', 'Rose'],
      [/\b(blue|cyan|sky|neela|nila)\b|नीला|নীল/i, 'cyan', 'Cyan'],
      [/\b(gold|yellow|amber|pila|golden)\b|पीला|गोल्ड|হলুদ/i, 'gold', 'Gold'],
      [/\b(purple|violet|baigani)\b|बैंगनी|পর্পল|বেগুনি/i, 'violet', 'Violet'],
      [/\b(white|safed|sada)\b|सफेद|সাদা/i, 'white', 'White'],
    ];
    for (const [re, col, label] of colorMap) {
      if (re.test(text)) {
        return {
          handled: true,
          setGlowLight: true,
          setGlowColor: col,
          expression: 'happy',
          animState: 'HAPPY',
          reply: pickLocalized(bucket, {
            bn: `${name}, স্টেজ লাইট ${label} রঙে অন করেছি!`,
            hi: `${name}, स्टेज लाइट ${label} रंग में ऑन कर दी है!`,
            en: `${name}, stage glow light set to ${label}!`,
            hinglish: `${name}, stage light ${label} color me on kar di hai!`,
          }),
        };
      }
    }
    if (TURN_ON_RE.test(text) || TURN_OFF_RE.test(text)) {
      const turnOn = !TURN_OFF_RE.test(text);
      return {
        handled: true,
        setGlowLight: turnOn,
        expression: 'happy',
        animState: turnOn ? 'HAPPY' : 'IDLE',
        reply: turnOn
          ? pickLocalized(bucket, {
              bn: `হ্যাঁ ${name}, লাইট অন করে দিয়েছি!`,
              hi: `हाँ ${name}, लाइट ऑन कर दी है!`,
              en: `Yes ${name}, stage light is ON!`,
              hinglish: `Haan ${name}, light ON kar di hai!`,
            })
          : pickLocalized(bucket, {
              bn: `ঠিক আছে ${name}, লাইট অফ করে দিয়েছি।`,
              hi: `ठीक है ${name}, लाइट ऑफ कर दी है।`,
              en: `Okay ${name}, stage light is OFF.`,
              hinglish: `Theek hai ${name}, light OFF kar di hai.`,
            }),
      };
    }
  }
  if (/लाइट\s*(ऑन|चालू|जलाओ)|লাইট\s*(অন|জ্বালাও)/.test(text)) {
    return {
      handled: true,
      setGlowLight: true,
      expression: 'happy',
      animState: 'HAPPY',
      reply: pickLocalized(bucket, {
        bn: `হ্যাঁ ${name}, লাইট অন করে দিয়েছি!`,
        hi: `हाँ ${name}, लाइट ऑन कर दी है!`,
        en: `Stage light is ON, ${name}!`,
        hinglish: `Haan ${name}, light ON kar di hai!`,
      }),
    };
  }
  if (/लाइट\s*(ऑफ|बंद|ऑफ़)|লাইট\s*(অফ|বন্ধ)/.test(text)) {
    return {
      handled: true,
      setGlowLight: false,
      expression: 'neutral',
      reply: pickLocalized(bucket, {
        bn: `ঠিক আছে ${name}, লাইট অফ করে দিয়েছি।`,
        hi: `ठीक है ${name}, लाइट ऑफ कर दी है।`,
        en: `Stage light is OFF, ${name}.`,
        hinglish: `Theek hai ${name}, light OFF kar di hai.`,
      }),
    };
  }

  // 8. Theme (Dark / Black / Light Mode)
  if (/\b(dark mode|black theme|dark theme|light mode|white theme)\b/i.test(lower) || /डार्क मोड|ब्लैक थीम|लाइट मोड|ডার্ক মোড|ব্ল্যাক থিম|লাইট মোড/.test(text)) {
    const isLight = /\b(light mode|white theme)\b/i.test(lower) || /लाइट मोड|লাইট মোড/.test(text);
    return {
      handled: true,
      phonePatch: { darkMode: !isLight },
      expression: 'happy',
      actions: [
        {
          id: makeActionId('theme'),
          type: 'device',
          label: isLight ? 'Light Mode enabled' : 'Black Theme enabled',
          payload: { action: 'toggle_setting', settingKey: 'darkMode', settingBool: !isLight },
        },
      ],
      reply: isLight
        ? pickLocalized(bucket, {
            bn: `${name}, লাইট মোড চালু করেছি!`,
            hi: `${name}, लाइट मोड चालू कर दिया है!`,
            en: `${name}, switched to light mode!`,
            hinglish: `${name}, light mode on kar diya hai!`,
          })
        : pickLocalized(bucket, {
            bn: `${name}, ব্ল্যাক থিম চালু করেছি!`,
            hi: `${name}, ब्लैक थीम चालू कर दी है!`,
            en: `${name}, switched to black theme!`,
            hinglish: `${name}, black theme on kar diya hai!`,
          }),
    };
  }

  // 9. Character Switch by voice
  const charMatches: Array<[RegExp, AnimeCharacterId, string]> = [
    [/\bsakura\b|सकुरा|সাকুরা/i, 'sakura', 'Sakura'],
    [/\bnova\b|नोवा|নোভা/i, 'nova', 'Nova'],
    [/\bmeera\b|\bmira\b|मीरा|মীরা/i, 'meera', 'Meera'],
    [/\bluna\b|लूना|লুনা/i, 'luna', 'Luna'],
    [/\bclassic\b|क्लासिक|ক্লাসিক/i, 'classic', 'TARA Classic'],
  ];
  for (const [re, id, label] of charMatches) {
    if (re.test(text) && (OPEN_VERB_RE.test(text) || /\b(change|switch|set|avatar|girl|character|ladki)\b|बदलो|चेंज|चेन्ज|বদলাও|চেঞ্জ/i.test(text))) {
      return {
        handled: true,
        setCharacter: id,
        expression: 'happy',
        animState: 'GREETING',
        reply: pickLocalized(bucket, {
          bn: `${name}, ${label} ক্যারেক্টার লাগিয়ে দিয়েছি!`,
          hi: `${name}, ${label} कैरेक्टर लगा दिया है!`,
          en: `${name}, switched to ${label}!`,
          hinglish: `${name}, ${label} character laga diya hai!`,
        }),
      };
    }
  }

  // 10. Language Switch by voice
  if (/\b(speak|talk|switch to|change language|bhasha)\b|में बोलो|বোলো|ভাষা/i.test(text)) {
    const langMap: Array<[RegExp, LanguageMode, string]> = [
      [/\bbengali\b|\bbangla\b|বাংলা|बांग्ला|बंगाली/i, 'bengali', 'বাংলা'],
      [/\bhindi\b|हिंदी|हिन्दी|হিন্দি/i, 'hindi', 'हिंदी'],
      [/\bhinglish\b|हिंग्लिश|হিংলিশ/i, 'hinglish', 'Hinglish'],
      [/\benglish\b|इंग्लिश|अंग्रेजी|ইংরেজি|ইংলিশ/i, 'english', 'English'],
    ];
    for (const [re, mode, label] of langMap) {
      if (re.test(text)) {
        return {
          handled: true,
          setLanguage: mode,
          expression: 'happy',
          reply:
            mode === 'bengali'
              ? `হ্যাঁ ${callNameFor(ctx.userName, 'bn')}! এখন থেকে আমি বাংলায় কথা বলবো।`
              : mode === 'hindi'
                ? `हाँ ${callNameFor(ctx.userName, 'hi')}! अब से मैं हिंदी में बात करूँगी।`
                : mode === 'english'
                  ? `Yes ${callNameFor(ctx.userName, 'en')}! I will speak in English now.`
                  : `Haan ${callNameFor(ctx.userName, 'hinglish')}! Ab se Hinglish me baat karungi.`,
          actions: [
            {
              id: makeActionId('lang'),
              type: 'device',
              label: `Language · ${label}`,
              payload: { language: mode },
            },
          ],
        };
      }
    }
  }

  // 11. Internal TARA Tab Navigation
  if (OPEN_VERB_RE.test(text) || /\b(show|go|tab|page)\b/i.test(lower)) {
    const tabMap: Array<[RegExp, AppTab, string]> = [
      [/\bsettings?\b|सेटिंग|সেটিং/i, 'settings', 'Settings'],
      [/\bhistory\b|हिस्ट्री|হিস্ট্রি/i, 'history', 'Voice History'],
      [/\bmaya\s*home\b|\bsmart\s*home\b|स्मार्ट\s*होम|স্মার্ট\s*হোম/i, 'maya-home', 'Maya Home'],
      [/\blive\s*pulse\b/i, 'live-pulse', 'Live Pulse'],
      [/\bstudio\b|स्टूडियो|স্টুডিও/i, 'studio', 'Studio'],
      [/\b(home|main screen)\b|होम|হোম/i, 'home', 'Home'],
    ];
    for (const [re, tab, label] of tabMap) {
      if (re.test(text) && !/\byoutube|google|chrome|whatsapp|spotify|maps|instagram|facebook\b/i.test(text)) {
        return {
          handled: true,
          openTab: tab,
          expression: 'happy',
          reply: pickLocalized(bucket, {
            bn: `হ্যাঁ ${name}, ${label} খুলে দিয়েছি!`,
            hi: `हाँ ${name}, ${label} खोल दिया है!`,
            en: `Opened ${label}, ${name}!`,
            hinglish: `Haan ${name}, ${label} khol diya hai!`,
          }),
        };
      }
    }
  }

  // 12. Phone Settings Quick Toggles (Wi-Fi, Bluetooth, DND, Flashlight, Airplane, Battery Saver, Volume, Brightness)
  const toggleDefs: Array<{ re: RegExp; key: keyof PhoneSettings; label: string }> = [
    { re: /\bwi-?fi\b|वाई-?फाई|वाईफाई|ওয়াইফাই|ওয়াইফাই/i, key: 'wifi', label: 'Wi-Fi' },
    { re: /\bbluetooth\b|ब्लूटूथ|ব্লুটুথ/i, key: 'bluetooth', label: 'Bluetooth' },
    { re: /\b(dnd|do not disturb)\b|डू नॉट डिस्टर्ब/i, key: 'dnd', label: 'Do Not Disturb' },
    { re: /\b(flashlight|torch|flash)\b|टॉर्च|फ्लैशलाइट|টর্চ|ফ্ল্যাশলাইট/i, key: 'flashlight', label: 'Flashlight' },
    { re: /\b(airplane|flight)\s*mode\b|फ्लाइट\s*मोड|एयरप्लेन|ফ্লাইট\s*মোড/i, key: 'airplane', label: 'Airplane Mode' },
    { re: /\bbattery\s*saver\b|बैटरी\s*सेवर|ব্যাটারি\s*সেভার/i, key: 'batterySaver', label: 'Battery Saver' },
  ];
  for (const def of toggleDefs) {
    if (def.re.test(text) && (TURN_ON_RE.test(text) || TURN_OFF_RE.test(text) || OPEN_VERB_RE.test(text))) {
      const nextVal = TURN_OFF_RE.test(text) ? false : TURN_ON_RE.test(text) ? true : !ctx.phoneSettings[def.key];
      return {
        handled: true,
        phonePatch: { [def.key]: nextVal },
        expression: 'happy',
        actions: [
          {
            id: makeActionId('setting'),
            type: 'device',
            label: `${def.label} · ${nextVal ? 'On' : 'Off'}`,
            payload: { action: 'toggle_setting', settingKey: def.key, settingBool: nextVal },
          },
        ],
        reply: pickLocalized(bucket, {
          bn: `${name}, ${def.label} ${nextVal ? 'অন' : 'অফ'} করে দিয়েছি!`,
          hi: `${name}, ${def.label} ${nextVal ? 'ऑन' : 'ऑफ'} कर दिया है!`,
          en: `${name}, ${def.label} is now ${nextVal ? 'ON' : 'OFF'}.`,
          hinglish: `${name}, ${def.label} ${nextVal ? 'ON' : 'OFF'} kar diya hai!`,
        }),
      };
    }
  }

  // Volume control
  if (/\b(volume|sound|awaz)\b|वॉल्यूम|आवाज़|ভলিউম/i.test(text) && /\b(\d+|up|down|badhao|kam|zyada|full|max|high|low|increase|decrease)\b|बढ़ाओ|कम|फुल|বাড়াও|কমাও/i.test(text)) {
    const numMatch = text.match(/\b(\d{1,3})\b/);
    let nextVol = ctx.phoneSettings.mediaVolume;
    if (numMatch) nextVol = Math.max(0, Math.min(100, Number(numMatch[1])));
    else if (/\b(full|max)\b|फुल/i.test(text)) nextVol = 100;
    else if (/\b(up|badhao|zyada|high|increase)\b|बढ़ाओ|বাড়াও/i.test(text)) nextVol = Math.min(100, nextVol + 20);
    else if (/\b(down|kam|low|decrease)\b|कम|কমাও/i.test(text)) nextVol = Math.max(0, nextVol - 20);
    return {
      handled: true,
      phonePatch: { mediaVolume: nextVol },
      expression: 'happy',
      actions: [
        {
          id: makeActionId('vol'),
          type: 'device',
          label: `Media volume · ${nextVol}%`,
          payload: { action: 'set_volume', volumeChannel: 'media', volumeLevel: nextVol },
        },
      ],
      reply: pickLocalized(bucket, {
        bn: `${name}, ভলিউম ${nextVol}% করেছি!`,
        hi: `${name}, वॉल्यूम ${nextVol}% कर दिया है!`,
        en: `${name}, media volume set to ${nextVol}%.`,
        hinglish: `${name}, media volume ${nextVol}% kar diya hai!`,
      }),
    };
  }

  // Brightness control
  if (/\b(brightness|roshni)\b|ब्राइटनेस|ব্রাইটনেস/i.test(text)) {
    const numMatch = text.match(/\b(\d{1,3})\b/);
    let nextBr = ctx.phoneSettings.brightness;
    if (numMatch) nextBr = Math.max(10, Math.min(100, Number(numMatch[1])));
    else if (/\b(full|max|up|badhao|high|increase)\b|बढ़ाओ|ফুল|বাড়াও/i.test(text)) nextBr = Math.min(100, nextBr + 20);
    else if (/\b(down|kam|low|decrease)\b|कम|কমাও/i.test(text)) nextBr = Math.max(10, nextBr - 20);
    return {
      handled: true,
      phonePatch: { brightness: nextBr },
      expression: 'happy',
      actions: [
        {
          id: makeActionId('br'),
          type: 'device',
          label: `Brightness · ${nextBr}%`,
          payload: { action: 'toggle_setting', settingKey: 'brightness', settingNumber: nextBr },
        },
      ],
      reply: pickLocalized(bucket, {
        bn: `${name}, ব্রাইটনেস ${nextBr}% করেছি!`,
        hi: `${name}, ब्राइटनेस ${nextBr}% कर दी है!`,
        en: `${name}, brightness set to ${nextBr}%.`,
        hinglish: `${name}, brightness ${nextBr}% kar di hai!`,
      }),
    };
  }

  // 13. Call / WhatsApp message commands
  const callMatch =
    text.match(/\b(?:call|phone lagao|ring)\s+(.+)/i) ||
    text.match(/^(.+?)\s+(?:ko|ke)\s+(?:call|फोन)\s*(?:karo|lagao|koro)?$/i) ||
    text.match(/^(.+?)\s+को\s+कॉल\s*(?:करो|लगाओ)?$/);
  if (callMatch && callMatch[1] && !/\b(me|you|back|on whatsapp|what|who|how|it|this|that)\b/i.test(callMatch[1])) {
    const contact = callMatch[1].replace(/\b(ko|please|karo|lagao|phone)\b/gi, '').trim();
    if (contact && contact.length < 32) {
      return {
        handled: true,
        startCallContact: contact,
        openTab: 'device',
        expression: 'happy',
        actions: [
          {
            id: makeActionId('call'),
            type: 'device',
            label: `Calling ${contact}`,
            payload: { action: 'call', contact },
          },
        ],
        reply: pickLocalized(bucket, {
          bn: `হ্যাঁ ${name}, ${contact}-কে কল করছি!`,
          hi: `हाँ ${name}, ${contact} को कॉल लगा रही हूँ!`,
          en: `Calling ${contact} now, ${name}!`,
          hinglish: `Haan ${name}, ${contact} ko call laga rahi hoon!`,
        }),
      };
    }
  }

  // 14. Maya Home smart home quick commands
  const mayaDefs: Array<{ re: RegExp; id: string; label: string }> = [
    { re: /\bliving\s*(?:room)?\s*light\b/i, id: 'living-light', label: 'Living Room Light' },
    { re: /\bbedroom\s*lamp\b|\blamp\b/i, id: 'bedroom-lamp', label: 'Bedroom Lamp' },
    { re: /\bac\b|एसी|এসি/i, id: 'ac-main', label: 'AC' },
    { re: /\bfan\b|पंखा|ফ্যান/i, id: 'ceiling-fan', label: 'Ceiling Fan' },
    { re: /\bcurtains?\b|पर्दे|পর্দা/i, id: 'smart-curtains', label: 'Smart Curtains' },
    { re: /\block\b|लॉक|লক/i, id: 'smart-lock', label: 'Smart Lock' },
    { re: /\bcoffee\b|कॉफी|কফি/i, id: 'coffee-maker', label: 'Coffee Maker' },
    { re: /\bgeyser\b|गीजर|গিজার/i, id: 'geyser', label: 'Geyser' },
  ];
  for (const dev of mayaDefs) {
    if (dev.re.test(text) && (TURN_ON_RE.test(text) || TURN_OFF_RE.test(text))) {
      const power = !TURN_OFF_RE.test(text);
      return {
        handled: true,
        mayaDevicePatch: { id: dev.id, power },
        expression: 'happy',
        actions: [
          {
            id: makeActionId('maya'),
            type: 'maya_home',
            label: `Maya Home · ${dev.label}`,
            detail: power ? 'On' : 'Off',
            payload: { deviceId: dev.id, deviceName: dev.label, power },
          },
        ],
        reply: pickLocalized(bucket, {
          bn: `${name}, ${dev.label} ${power ? 'অন' : 'অফ'} করে দিয়েছি!`,
          hi: `${name}, ${dev.label} ${power ? 'ऑन' : 'ऑफ'} कर दिया है!`,
          en: `${name}, turned ${dev.label} ${power ? 'ON' : 'OFF'}.`,
          hinglish: `${name}, ${dev.label} ${power ? 'ON' : 'OFF'} kar diya hai!`,
        }),
      };
    }
  }

  // 15. REAL APP / WEBSITE / YOUTUBE / CHROME OPEN & SEARCH COMMANDS!
  const matchedApp = APP_LINKS.find((spec) => spec.patterns.some((re) => re.test(text)));
  if (matchedApp) {
    const isChromeOrGoogle = matchedApp.name === 'Chrome';
    const wantsOpen = OPEN_VERB_RE.test(text);
    const wantsSearch = SEARCH_VERB_RE.test(text);
    const isLiveQ = isWebQuestion(text);
    const query = extractSearchQuery(text);

    // If user asks a live factual question while mentioning Google/Chrome/Internet,
    // let AI answer it live AND attach the direct tap-to-open search button!
    if (isChromeOrGoogle && isLiveQ) {
      const searchQ = query || text;
      return {
        handled: false,
        continueToAI: true,
        extraSources: [
          {
            url: `https://www.google.com/search?q=${encodeURIComponent(searchQ)}`,
            title: `Google: ${searchQ.slice(0, 32)}`,
          },
        ],
        reply: '',
      };
    }

    if (wantsOpen || wantsSearch || matchedApp.name === 'YouTube') {
      const hasSearchQuery = Boolean(query && query.length >= 2 && (wantsSearch || !isChromeOrGoogle || query.split(' ').length >= 1));
      // For bare "YouTube open karo" / "Chrome open karo", open homepage directly
      const isBareOpen = !query || /^(?:app|website|site|browser|page|home|link)$/i.test(query);
      const targetUrl =
        !isBareOpen && hasSearchQuery && matchedApp.searchUrl
          ? matchedApp.searchUrl(query)
          : matchedApp.baseUrl;
      const linkTitle =
        !isBareOpen && hasSearchQuery && matchedApp.searchUrl
          ? matchedApp.name === 'YouTube'
            ? `YouTube: ${query.slice(0, 36)}`
            : `${matchedApp.name}: ${query.slice(0, 36)}`
          : `Open ${matchedApp.name === 'Chrome' ? 'Google Chrome' : matchedApp.name}`;

      const isBareAppOnly =
        /^(?:youtube|you\s*tube|spotify|instagram|facebook|whatsapp|google\s*maps?|gmail|telegram|netflix|chrome|google|wikipedia|play\s*store|यूट्यूब|গুগল|ক্রোম|ইউটিউব|गूगल|क्रोम|व्हाट्सएप|इंस्टाग्राम|ফেসবুক|হোয়াটসঅ্যাপ)[\s।!?.]*$/i.test(
          text
        );

      // If it's a song/search command, direct open command, or bare app name after wake word, open immediately!
      if (wantsOpen || wantsSearch || isBareAppOnly) {
        const displayName = matchedApp.name === 'Chrome' ? 'Google' : matchedApp.name;
        const reply =
          !isBareOpen && hasSearchQuery && matchedApp.searchUrl
            ? pickLocalized(bucket, {
                bn: `হ্যাঁ ${name}! ${displayName}-এ "${query}" খুলে দিচ্ছি!`,
                hi: `हाँ ${name}! ${displayName} पर "${query}" खोल रही हूँ!`,
                en: `Opening "${query}" on ${displayName}, ${name}!`,
                hinglish: `Haan ${name}! ${displayName} par "${query}" khol rahi hoon!`,
              })
            : pickLocalized(bucket, {
                bn: `হ্যাঁ ${name}! ${displayName} খুলে দিচ্ছি!`,
                hi: `हाँ ${name}! ${displayName} खोल रही हूँ!`,
                en: `Opening ${displayName} right now, ${name}!`,
                hinglish: `Haan ${name}! ${displayName} khol rahi hoon!`,
              });

        return {
          handled: true,
          expression: 'happy',
          animState: 'HAPPY',
          openAppName: matchedApp.isNativeMockApp ? matchedApp.name : displayName,
          autoOpenUrl: targetUrl,
          sources: [{ url: targetUrl, title: linkTitle }],
          actions: [
            {
              id: makeActionId('open'),
              type: 'device',
              label: linkTitle,
              detail: 'Opening…',
              payload: { action: 'open_app', appName: displayName, url: targetUrl },
            },
          ],
          reply,
        };
      }
    }
  }

  // 16. Direct domain / website ("open example.com")
  if (OPEN_VERB_RE.test(text)) {
    const directSite = extractDirectWebsite(text);
    if (directSite) {
      return {
        handled: true,
        expression: 'happy',
        animState: 'HAPPY',
        openAppName: directSite.host,
        autoOpenUrl: directSite.url,
        sources: [{ url: directSite.url, title: `Open ${directSite.host}` }],
        actions: [
          {
            id: makeActionId('site'),
            type: 'device',
            label: `Open ${directSite.host}`,
            detail: 'Opening…',
            payload: { action: 'open_app', appName: directSite.host, url: directSite.url },
          },
        ],
        reply: pickLocalized(bucket, {
          bn: `হ্যাঁ ${name}! ${directSite.host} খুলে দিচ্ছি!`,
          hi: `हाँ ${name}! ${directSite.host} खोल रही हूँ!`,
          en: `Opening ${directSite.host}, ${name}!`,
          hinglish: `Haan ${name}! ${directSite.host} khol rahi hoon!`,
        }),
      };
    }
  }

  // 17. Generic "play song / music" without naming YouTube → YouTube music link!
  if (
    /\b(play|bajao|sunao)\b|चलाओ|बजाओ|सुनाओ|চালাও|বাজাও|শোনাও/i.test(text) &&
    /\b(song|songs|music|gaana|gana|video|bhajan|naat|rap)\b|गाना|सॉन्ग|वीडियो|म्यूजिक|গান|ভিডিও|মিউজিক/i.test(text)
  ) {
    const q = extractSearchQuery(text) || 'latest Hindi songs';
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
    return {
      handled: true,
      expression: 'happy',
      animState: 'HAPPY',
      openAppName: 'YouTube',
      autoOpenUrl: url,
      sources: [{ url, title: `Play on YouTube: ${q.slice(0, 32)}` }],
      actions: [
        {
          id: makeActionId('yt_play'),
          type: 'device',
          label: `YouTube: ${q.slice(0, 32)}`,
          detail: 'Opening…',
          payload: { action: 'open_app', appName: 'YouTube', url },
        },
      ],
      reply: pickLocalized(bucket, {
        bn: `হ্যাঁ ${name}! YouTube-এ "${q}" চালাচ্ছি!`,
        hi: `हाँ ${name}! YouTube पर "${q}" चला रही हूँ!`,
        en: `Playing "${q}" on YouTube, ${name}!`,
        hinglish: `Haan ${name}! YouTube par "${q}" chala rahi hoon!`,
      }),
    };
  }

  // 18. Generic search command without naming Chrome/Google ("... search karo", "search ...")
  if (SEARCH_VERB_RE.test(text) && !isWebQuestion(text)) {
    const q = extractSearchQuery(text) || text;
    if (q) {
      return {
        handled: false,
        continueToAI: true,
        extraSources: [
          {
            url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
            title: `Google: ${q.slice(0, 32)}`,
          },
        ],
        reply: '',
      };
    }
  }

  // 19. Live web question (weather, news, score, price, etc.) → let AI search live AND provide backup Google link!
  if (isWebQuestion(text)) {
    return {
      handled: false,
      continueToAI: true,
      extraSources: [
        {
          url: `https://www.google.com/search?q=${encodeURIComponent(text)}`,
          title: `Google: ${text.slice(0, 32)}`,
        },
      ],
      reply: '',
    };
  }

  return { handled: false, reply: '' };
}
