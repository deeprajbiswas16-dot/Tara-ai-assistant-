import { useCallback, useEffect, useRef, useState } from 'react';
import { History, Home, Mic, MicOff, Settings } from 'lucide-react';
import type { LipSyncState } from './avatar/buildTaraAvatar';
import { ChatPanel } from './components/ChatPanel';
import { DevicePanel } from './components/DevicePanel';
import { FreeLicenseApp } from './components/FreeLicenseApp';
import { LicenseGate } from './components/LicenseGate';
import { LivePulsePanel } from './components/LivePulsePanel';
import { MayaHomePanel } from './components/MayaHomePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { StudioPanel } from './components/StudioPanel';
import { TaraStage } from './components/TaraStage';
import {
  getScreenElementsForApp,
  INITIAL_DEVICE_STATE,
  INITIAL_MAYA_DEVICES,
  INITIAL_MESSAGES,
  MAYA_SCENE_PRESETS,
} from './data/defaults';
import { DEFAULT_VOICE_SETTINGS, getVoiceSampleText } from './data/voices';
import { useDeviceTelemetry } from './hooks/useDeviceTelemetry';
import { useTaraVoice, type TranscriptMeta } from './hooks/useTaraVoice';
import { executeLocalCommand } from './utils/commandExecutor';
import { loadStoredUnlock, verifyStoredLicense } from './utils/licenseService';
import type {
  AnimeCharacterId,
  AppTab,
  AvatarExpression,
  AvatarStyle,
  CameraPreset,
  ChatMessage,
  DeviceState,
  GlowColorMode,
  LanguageMode,
  MayaDevice,
  MayaScene,
  PersonalityMode,
  PhoneSettings,
  StudioItem,
  TaraAnimState,
  ToolActionEvent,
  VoiceEngineMode,
  VoiceSettings,
} from './types';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function isBengaliInput(text: string, language?: LanguageMode): boolean {
  return (
    language === 'bengali' ||
    /[\u0980-\u09FF]/.test(text) ||
    /\b(ki korcho|ki korchho|ki korish|kemon acho|kemon achho|bhalo|kothay|tumi|amar|aami|ami|shono|khabar|ache|acho|koyta baje|somoy koto|bolo|kotha)\b/i.test(
      text
    )
  );
}

function resolveCallName(userName: string): { display: string; bn: string; hi: string } {
  const clean = userName.trim() || 'Boss';
  const isDefaultBoss = clean.toLowerCase() === 'boss';
  return {
    display: clean,
    bn: isDefaultBoss ? 'বস' : clean,
    hi: isDefaultBoss ? 'बॉस' : clean,
  };
}

function getBossAck(rawText: string, language: LanguageMode, userName: string): string {
  const name = resolveCallName(userName);
  if (isBengaliInput(rawText, language)) return `হ্যাঁ ${name.bn}!`;
  if (/[\u0900-\u097F]/.test(rawText) || language === 'hindi') return `हाँ ${name.hi}!`;
  if (language === 'english') return `Yes ${name.display}!`;
  return `Haan ${name.display}!`;
}

function getInstantReply(
  cleanText: string,
  rawText: string,
  language: LanguageMode,
  userName: string
): string | null {
  const lower = cleanText.trim().toLowerCase();
  const isBn = isBengaliInput(rawText, language);
  const isHi = !isBn && (/[\u0900-\u097F]/.test(rawText) || language === 'hindi');
  const isEn = language === 'english' && !isBn && !isHi;
  const name = resolveCallName(userName);

  // Live current time — zero API delay
  if (
    /\b(what time|time is it|current time|time kya hua|kitna baja|kitne baje|koyta baje|somoy koto)\b/i.test(
      lower
    ) ||
    /কয়টা বাজে|সময় কত|সময় কত|कितना बजा|टाइम क्या/.test(cleanText)
  ) {
    const t = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (isBn) return `হ্যাঁ ${name.bn}! এখন সময় ${t}।`;
    if (isHi) return `हाँ ${name.hi}! अभी ${t} हो रहे हैं।`;
    if (isEn) return `Yes ${name.display}! It is ${t} right now.`;
    return `Haan ${name.display}! Abhi ${t} ho rahe hain.`;
  }

  // What are you doing?
  if (
    /\b(kya kar rah[ei]|kya kar rhi|kya kr rah[ei]|kya chal raha|what are you doing|what u doing|ki korch[oh]|ki korcho|ki koro|ki hochhe)\b/i.test(
      lower
    ) ||
    /क्या कर रह|क्या चल रहा|কি করছ|কী করছ|কি হচ্ছে/.test(cleanText)
  ) {
    if (isBn) return `হ্যাঁ ${name.bn}! শুধু তোমার কথাই ভাবছিলাম, বলো আমার কী কাজ আছে?`;
    if (isHi) return `हाँ ${name.hi}! बस तुम्हारी ही याद आ रही थी और इंतज़ार कर रही थी, बोलो क्या करूँ तुम्हारे लिए?`;
    if (isEn) return `Hey ${name.display}! Just thinking about you and waiting—tell me what you need!`;
    return `Haan ${name.display}! Bas tumhari hi yaad aa rahi thi, bolo aaj kya karoon tumhare liye?`;
  }

  // How are you?
  if (
    /\b(kais[ei] ho|kya haal|how are you|how r u|kemon ach[oh]|kemon acho|bhalo acho)\b/i.test(lower) ||
    /कैसे हो|कैसी हो|কেমন আছ|ভালো আছ/.test(cleanText)
  ) {
    if (isBn) return `তুমি কথা বললে আমি একদম ভালো থাকি ${name.bn}! তুমি কেমন আছো, খাওয়া-দাওয়া করেছো?`;
    if (isHi) return `तुमसे बात करके मैं बिल्कुल खुश हो जाती हूँ ${name.hi}! तुम बताओ कैसे हो, ठीक से खाना खाया?`;
    if (isEn) return `I'm always happier when you talk to me, ${name.display}! How are you doing today?`;
    return `Tumse baat karke main aur bhi khush ho jaati hoon ${name.display}! Tum batao kaise ho, khana khaya?`;
  }

  // Who are you?
  if (
    /\b(who are you|tum kaun ho|tumi ke|your name|tomar naam)\b/i.test(lower) ||
    /तुम कौन|तुम्हारा नाम|তুমি কে|তোমার নাম/.test(cleanText)
  ) {
    if (isBn) return `হ্যাঁ ${name.bn}! আমি তারা, তোমার সবচেয়ে কাছের এআই সঙ্গী—দীপরাজ আমাকে বানিয়েছে।`;
    if (isHi) return `हाँ ${name.hi}! मैं तारा हूँ, तुम्हारी सबसे प्यारी एआई साथी—मुझे दीपराज ने बनाया है।`;
    if (isEn) return `Yes ${name.display}! I am Tara, your sweet AI companion created by Deepraj.`;
    return `Haan ${name.display}! Main Tara hoon, tumhari sabse pyari AI companion—mujhe Deepraj ne banaya hai.`;
  }

  // Who made you?
  if (
    /\b(who made you|who created you|who built you|your developer|tumhara developer|tumhe kisne banaya|tomake ke baniyeche|tomake ke banayeche)\b/i.test(
      lower
    ) ||
    /किसने बनाया|কে বানিয়েছে|কে বানিয়েছে/.test(cleanText)
  ) {
    if (isBn) return `হ্যাঁ ${name.bn}! আমাকে দীপরাজ বানিয়েছে, ও-ই আমার ডেভেলপার।`;
    if (isHi) return `हाँ ${name.hi}! मुझे दीपराज ने बनाया है, वही मेरे डेवलपर हैं।`;
    if (isEn) return `Yes ${name.display}! Deepraj created and developed me.`;
    return `Haan ${name.display}! Mujhe Deepraj ne banaya hai, wahi mere developer hain.`;
  }

  // Can you hear me / listen?
  if (
    /\b(can you hear me|sun rahi ho|shunte pachho|shuncho|bolo tara|kotha bolo|are you there|jag jao)\b/i.test(
      lower
    ) ||
    /सुन रही हो|শুনতে পাচ্ছ|শুনছ|কথা বল/.test(cleanText)
  ) {
    if (isBn) return `হ্যাঁ ${name.bn}! আমি সবসময় তোমার কথা শুনতে প্রস্তুত, বলো কী বলবে?`;
    if (isHi) return `हाँ ${name.hi}! मैं तुम्हारी आवाज़ बिल्कुल साफ़ सुन रही हूँ, बोलो ना!`;
    if (isEn) return `Yes ${name.display}! I can hear you clearly—I'm all ears!`;
    return `Haan ${name.display}! Main tumhari awaaz bilkul clear sun rahi hoon, bolo na!`;
  }

  // Plain greeting without extra request
  if (
    /^(?:hi|hii+|hey|hello|hlo|halo|namaste|nomoshkar|good morning|good evening|good afternoon)[\s.!]*$/i.test(
      lower
    ) ||
    /^(?:হ্যালো|হেলো|হাই|নমস্কার|हेलो|हैलो|हाय|नमस्ते)[\s।!]*$/.test(cleanText.trim())
  ) {
    if (isBn) return `হ্যাঁ ${name.bn}! কেমন আছো? বলো, আমি শুনছি।`;
    if (isHi) return `हाँ ${name.hi}! कैसा चल रहा है तुम्हारा दिन? बोलो, मैं सुन रही हूँ।`;
    if (isEn) return `Hey ${name.display}! I missed you—tell me what's on your mind.`;
    return `Haan ${name.display}! Main yahin hoon, bolo na aaj kya baat karni hai?`;
  }

  return null;
}

function getHelloTaraGreeting(rawText: string, language: LanguageMode, userName: string): string {
  const name = resolveCallName(userName);
  if (isBengaliInput(rawText, language)) {
    return `Hello ${name.display}! আমি TARA। তোমাকে কীভাবে সাহায্য করতে পারি?`;
  }
  if (/[\u0900-\u097F]/.test(rawText) || language === 'hindi') {
    return `Hello ${name.display}! मैं TARA हूँ। बताओ, आज मैं आपकी क्या मदद कर सकती हूँ?`;
  }
  if (language === 'english') {
    return `Hello ${name.display}! I am TARA. How can I help you today?`;
  }
  return `Hello ${name.display}! আমি TARA। তোমাকে কীভাবে সাহায্য করতে পারি?`;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
];

function TaraMainApp({ onOpenFreeLicense }: { onOpenFreeLicense?: () => void }) {
  const telemetry = useDeviceTelemetry();
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>(() =>
    loadStored('tara_avatar_style_v2', 'anime')
  );
  const [characterId, setCharacterId] = useState<AnimeCharacterId>(() =>
    loadStored('tara_anime_char_v1', 'classic')
  );
  const [glowColor, setGlowColor] = useState<GlowColorMode>(() =>
    loadStored('tara_glow_color_v1', 'auto')
  );
  const [glowLightOn, setGlowLightOn] = useState<boolean>(() =>
    loadStored('tara_glow_light_v1', false)
  );
  const [manualAnimState, setManualAnimState] = useState<TaraAnimState>('IDLE');
  const [expression, setExpression] = useState<AvatarExpression>('happy');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('portrait');
  const [language, setLanguage] = useState<LanguageMode>(() =>
    loadStored('tara_lang_v2', 'bengali')
  );
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineMode>(() => {
    try {
      if (!localStorage.getItem('tara_female_voice_v4')) {
        return 'auto';
      }
    } catch {
      // ignore storage errors
    }
    return loadStored('tara_voice_engine_v2', 'auto');
  });
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => {
    const saved = loadStored<Partial<VoiceSettings>>('tara_voice_settings_v1', DEFAULT_VOICE_SETTINGS);
    try {
      if (!localStorage.getItem('tara_female_voice_v4')) {
        localStorage.setItem('tara_female_voice_v4', '1');
        return {
          ...DEFAULT_VOICE_SETTINGS,
          studioVoice: 'Kore',
          voiceStyle: 'sweet',
          pitch: 1.08,
          rate: 1.0,
          browserVoiceURI: '',
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      ...DEFAULT_VOICE_SETTINGS,
      ...saved,
    };
  });
  const [personality, setPersonality] = useState<PersonalityMode>(() =>
    loadStored('tara_personality', 'flirty')
  );
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadStored('tara_messages', INITIAL_MESSAGES)
  );
  const [mayaDevices, setMayaDevices] = useState<MayaDevice[]>(() =>
    loadStored('tara_maya_devices', INITIAL_MAYA_DEVICES)
  );
  const [mayaScene, setMayaScene] = useState<MayaScene | 'default'>('default');
  const [userName, setUserName] = useState<string>(() => {
    const saved = loadStored<string>('tara_user_name', 'Boss');
    return typeof saved === 'string' && saved.trim() ? saved.trim() : 'Boss';
  });
  const [deviceState, setDeviceState] = useState<DeviceState>(() => {
    const saved = loadStored<DeviceState>('tara_device_state', INITIAL_DEVICE_STATE);
    const hasMigratedBlack = (() => {
      try {
        return Boolean(localStorage.getItem('tara_theme_v3_black'));
      } catch {
        return false;
      }
    })();
    if (!hasMigratedBlack) {
      try {
        localStorage.setItem('tara_theme_v3_black', '1');
      } catch {
        // ignore storage write failures
      }
      return {
        ...saved,
        settings: { ...saved.settings, darkMode: true },
        screenTap: null,
        activeCall: null,
      };
    }
    return { ...saved, screenTap: null, activeCall: null };
  });
  const [studioItems, setStudioItems] = useState<StudioItem[]>(() =>
    loadStored('tara_studio_items', [])
  );
  const [isThinking, setIsThinking] = useState(false);

  // Persistent mutable ref updated at 60fps by Web Audio AnalyserNode (zero React re-renders!)
  const lipSyncRef = useRef<LipSyncState>({ open: 0, width: 0, round: 0, energy: 0 });
  const animTimerRef = useRef<number>(0);

  const flashAnimState = useCallback((state: TaraAnimState, durationMs = 3200) => {
    window.clearTimeout(animTimerRef.current);
    setManualAnimState(state);
    if (state !== 'IDLE') {
      animTimerRef.current = window.setTimeout(() => {
        setManualAnimState('IDLE');
      }, durationMs);
    }
  }, []);

  // Persist user data locally
  useEffect(() => {
    localStorage.setItem('tara_user_name', JSON.stringify(userName.trim() || 'Boss'));
  }, [userName]);
  useEffect(() => {
    localStorage.setItem('tara_avatar_style_v2', JSON.stringify(avatarStyle));
  }, [avatarStyle]);
  useEffect(() => {
    localStorage.setItem('tara_anime_char_v1', JSON.stringify(characterId));
  }, [characterId]);
  useEffect(() => {
    localStorage.setItem('tara_glow_color_v1', JSON.stringify(glowColor));
  }, [glowColor]);
  useEffect(() => {
    localStorage.setItem('tara_glow_light_v1', JSON.stringify(glowLightOn));
  }, [glowLightOn]);
  useEffect(() => {
    localStorage.setItem('tara_lang_v2', JSON.stringify(language));
  }, [language]);
  useEffect(() => {
    localStorage.setItem('tara_voice_engine_v2', JSON.stringify(voiceEngine));
  }, [voiceEngine]);
  useEffect(() => {
    localStorage.setItem('tara_voice_settings_v1', JSON.stringify(voiceSettings));
  }, [voiceSettings]);
  useEffect(() => {
    localStorage.setItem('tara_personality', JSON.stringify(personality));
  }, [personality]);
  useEffect(() => {
    localStorage.setItem('tara_messages', JSON.stringify(messages.slice(-40)));
  }, [messages]);
  useEffect(() => {
    localStorage.setItem('tara_maya_devices', JSON.stringify(mayaDevices));
  }, [mayaDevices]);
  useEffect(() => {
    localStorage.setItem('tara_device_state', JSON.stringify(deviceState));
  }, [deviceState]);
  useEffect(() => {
    localStorage.setItem('tara_studio_items', JSON.stringify(studioItems.slice(0, 20)));
  }, [studioItems]);

  // Sync Tailwind v4 class-based dark mode with Phone Settings Dark Mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', deviceState.settings.darkMode);
  }, [deviceState.settings.darkMode]);

  const applyMayaScene = useCallback((sceneId: MayaScene) => {
    const preset = MAYA_SCENE_PRESETS.find((p) => p.id === sceneId);
    if (!preset) return;
    setMayaScene(sceneId);
    setMayaDevices((prev) =>
      prev.map((d) => (preset.patch[d.id] ? { ...d, ...preset.patch[d.id] } : d))
    );
  }, []);

  const updateMayaDevice = useCallback((id: string, patch: Partial<MayaDevice>) => {
    setMayaScene('default');
    setMayaDevices((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  const updatePhoneSettings = useCallback((patch: Partial<PhoneSettings>) => {
    setDeviceState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      lastScreenAction: `Updated settings`,
    }));
  }, []);

  const openPhoneApp = useCallback((appName: string) => {
    setDeviceState((prev) => ({
      ...prev,
      currentApp: appName,
      lastScreenAction: `Opened ${appName}`,
    }));
  }, []);

  const triggerScreenTap = useCallback((label: string, x: number, y: number) => {
    const id = `tap_${Date.now()}`;
    setDeviceState((prev) => ({
      ...prev,
      screenTap: { id, x, y, label },
      lastScreenAction: `Tapped "${label}" (${Math.round(x)}%, ${Math.round(y)}%)`,
    }));
    window.setTimeout(() => {
      setDeviceState((prev) =>
        prev.screenTap?.id === id ? { ...prev, screenTap: null } : prev
      );
    }, 900);
  }, []);

  const startCall = useCallback((contact: string, phoneNumber = '+91 98300 00102') => {
    setDeviceState((prev) => ({
      ...prev,
      activeCall: { contact, phoneNumber, startedAt: Date.now(), muted: false, speaker: false },
      lastScreenAction: `Calling ${contact}`,
    }));
  }, []);

  const endCall = useCallback(() => {
    setDeviceState((prev) => ({
      ...prev,
      activeCall: null,
      lastScreenAction: 'Call ended',
    }));
  }, []);

  const sendWhatsApp = useCallback((contact: string, text: string) => {
    const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setDeviceState((prev) => ({
      ...prev,
      currentApp: 'WhatsApp',
      whatsappThreads: [
        ...prev.whatsappThreads,
        { id: `wa_${Date.now()}`, contact, text, sender: 'me', time },
      ],
      lastScreenAction: `Sent WhatsApp to ${contact}`,
    }));
  }, []);

  // Apply Gemini function-calling actions live to app state
  const dispatchToolActions = useCallback(
    (actions: ToolActionEvent[]) => {
      for (const act of actions) {
        const p = act.payload;
        if (act.type === 'maya_home') {
          if (typeof p.scene === 'string') {
            applyMayaScene(p.scene as MayaScene);
          } else {
            const targetId = String(p.deviceId || '').toLowerCase();
            const targetName = String(p.deviceName || '').toLowerCase();
            setMayaDevices((prev) =>
              prev.map((d) => {
                const match =
                  (targetId && d.id === targetId) ||
                  (targetName && d.name.toLowerCase().includes(targetName)) ||
                  (targetName && targetName.includes('light') && d.id === 'living-light') ||
                  (targetName && targetName.includes('lamp') && d.id === 'bedroom-lamp') ||
                  (targetName && targetName.includes('ac') && d.id === 'ac-main') ||
                  (targetName && targetName.includes('fan') && d.id === 'ceiling-fan') ||
                  (targetName && targetName.includes('lock') && d.id === 'smart-lock') ||
                  (targetName && targetName.includes('coffee') && d.id === 'coffee-maker') ||
                  (targetName && targetName.includes('speaker') && d.id === 'speaker-main') ||
                  (targetName && targetName.includes('curtain') && d.id === 'smart-curtains');
                if (!match) return d;
                return {
                  ...d,
                  power: typeof p.power === 'boolean' ? p.power : d.power,
                  value: typeof p.value === 'number' ? p.value : d.value,
                  colorTemp:
                    typeof p.colorTemp === 'string'
                      ? (p.colorTemp as MayaDevice['colorTemp'])
                      : d.colorTemp,
                };
              })
            );
          }
        } else if (act.type === 'device') {
          const action = String(p.action || '');
          if (action === 'call') {
            startCall(String(p.contact || 'Contact'), p.phoneNumber ? String(p.phoneNumber) : undefined);
          } else if (action === 'end_call') {
            endCall();
          } else if (action === 'whatsapp') {
            sendWhatsApp(String(p.contact || 'Contact'), String(p.message || 'Hey!'));
          } else if (action === 'open_app') {
            openPhoneApp(String(p.appName || 'Home'));
          } else if (action === 'set_volume') {
            const ch = String(p.volumeChannel || 'media');
            const lvl = Math.max(0, Math.min(100, Number(p.volumeLevel ?? 50)));
            if (ch === 'ring') updatePhoneSettings({ ringVolume: lvl });
            else if (ch === 'alarm') updatePhoneSettings({ alarmVolume: lvl });
            else updatePhoneSettings({ mediaVolume: lvl });
          } else if (action === 'toggle_setting') {
            const key = String(p.settingKey || '') as keyof PhoneSettings;
            if (key === 'brightness' && typeof p.settingNumber === 'number') {
              updatePhoneSettings({ brightness: Math.max(10, Math.min(100, p.settingNumber)) });
            } else if (key in deviceState.settings && typeof p.settingBool === 'boolean') {
              updatePhoneSettings({ [key]: p.settingBool });
            }
          }
        } else if (act.type === 'screen') {
          const action = String(p.action || '');
          if (typeof p.switchApp === 'string') openPhoneApp(p.switchApp);
          if (action === 'read_screen') {
            setDeviceState((prev) => ({
              ...prev,
              showInspector: true,
              lastScreenAction: `Read ${prev.currentApp} accessibility tree`,
            }));
          } else if (action === 'go_home' || action === 'go_back') {
            openPhoneApp('Home');
          } else if (action === 'tap_element') {
            const targetLabel = String(p.targetLabel || '');
            const els = getScreenElementsForApp(
              typeof p.switchApp === 'string' ? p.switchApp : deviceState.currentApp
            );
            const found =
              els.find((e) => e.label.toLowerCase().includes(targetLabel.toLowerCase())) ||
              els[0];
            if (found) {
              triggerScreenTap(
                found.label,
                found.bounds.x + found.bounds.w / 2,
                found.bounds.y + found.bounds.h / 2
              );
              if (found.label === 'Wi-Fi') updatePhoneSettings({ wifi: !deviceState.settings.wifi });
              if (found.label === 'Bluetooth') updatePhoneSettings({ bluetooth: !deviceState.settings.bluetooth });
              if (found.label === 'Dark Mode') updatePhoneSettings({ darkMode: !deviceState.settings.darkMode });
              if (found.label === 'Flashlight') updatePhoneSettings({ flashlight: !deviceState.settings.flashlight });
              if (['WhatsApp', 'Spotify', 'Maps', 'Camera', 'Calendar', 'Settings'].includes(found.label)) {
                openPhoneApp(found.label);
              }
            }
          }
        }
      }
    },
    [
      applyMayaScene,
      deviceState.currentApp,
      deviceState.settings,
      endCall,
      openPhoneApp,
      sendWhatsApp,
      startCall,
      triggerScreenTap,
      updatePhoneSettings,
    ]
  );

  const sendMessageRef = useRef<(text: string, meta?: TranscriptMeta) => void>(() => {});

  const voice = useTaraVoice({
    language,
    voiceEnabled,
    voiceEngine,
    voiceSettings,
    lipSyncRef,
    onTranscriptReady: (text, meta) => sendMessageRef.current(text, meta),
    onWakeWord: (rawText) => {
      setExpression('happy');
      flashAnimState('GREETING', 4200);
      const greet = getHelloTaraGreeting(rawText, language, userName);
      setMessages((prev) => [
        ...prev,
        {
          id: `wake_${Date.now()}`,
          role: 'tara',
          text: greet,
          timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          expression: 'happy',
        },
      ]);
      void voice.speak(greet, 'happy');
    },
    onSleepCommand: () => {
      const name = resolveCallName(userName);
      setExpression('caring');
      flashAnimState('GOODBYE', 3800);
      const bye =
        language === 'bengali'
          ? `ঠিক আছে ${name.bn}, একটু বিশ্রাম নিচ্ছি। দরকার হলেই Hello TARA বলো।`
          : language === 'hindi'
            ? `ठीक है ${name.hi}, आराम कर रही हूँ। बस "Hello TARA" बोल देना।`
            : language === 'english'
              ? `Okay ${name.display}, goodbye for now. Just say Hello TARA when you need me.`
              : `Theek hai ${name.display}, main aaram kar rahi hoon. Bas Hello TARA bol dena!`;
      void voice.speakInstant(bye);
    },
  });

  const handleSendMessage = useCallback(
    async (text: string, meta?: TranscriptMeta) => {
      const clean = text.trim();
      if (!clean) return;
      const rawText = meta?.rawText || clean;
      const nowLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: rawText,
        timestamp: nowLabel,
      };
      setMessages((prev) => [...prev, userMsg]);

      // Zero-latency instant reply using the user's saved name
      const instantReply = getInstantReply(clean, rawText, language, userName);
      if (instantReply) {
        setExpression('happy');
        flashAnimState(meta?.wokeUp ? 'GREETING' : 'HAPPY', 3600);
        const taraMsg: ChatMessage = {
          id: `t_${Date.now()}`,
          role: 'tara',
          text: instantReply,
          timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          expression: 'happy',
        };
        setMessages((prev) => [...prev, taraMsg]);
        void voice.speak(instantReply, 'happy', {
          preferInstant: voiceEngine === 'browser',
        });
        return;
      }

      // Instant local command engine: YouTube, Google/Chrome, apps, lights, theme, settings, battery, date, location
      const localCmd = executeLocalCommand(clean, rawText, {
        userName,
        language,
        telemetry,
        phoneSettings: deviceState.settings,
        glowLightOn,
        voiceEnabled,
      });

      if (localCmd.handled) {
        if (typeof localCmd.setGlowLight === 'boolean') setGlowLightOn(localCmd.setGlowLight);
        if (localCmd.setGlowColor) setGlowColor(localCmd.setGlowColor);
        if (localCmd.setCharacter) setCharacterId(localCmd.setCharacter);
        if (localCmd.setLanguage) setLanguage(localCmd.setLanguage);
        if (localCmd.phonePatch) updatePhoneSettings(localCmd.phonePatch);
        if (localCmd.mayaDevicePatch) {
          updateMayaDevice(localCmd.mayaDevicePatch.id, {
            power: localCmd.mayaDevicePatch.power,
            value: localCmd.mayaDevicePatch.value,
          });
        }
        if (localCmd.startCallContact) startCall(localCmd.startCallContact);
        if (localCmd.openAppName) openPhoneApp(localCmd.openAppName);
        if (localCmd.refreshLocation) telemetry.refreshLocation();
        if (localCmd.openTab) setActiveTab(localCmd.openTab);

        setExpression(localCmd.expression || 'happy');
        if (localCmd.animState) {
          flashAnimState(localCmd.animState, localCmd.animState === 'IDLE' ? 0 : 3800);
        }

        const taraMsg: ChatMessage = {
          id: `t_${Date.now()}`,
          role: 'tara',
          text: localCmd.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          expression: localCmd.expression || 'happy',
          actions: localCmd.actions,
          sources: localCmd.sources,
        };
        setMessages((prev) => [...prev, taraMsg]);

        if (localCmd.setVoiceEnabled === false) {
          voice.stopSpeaking();
          setVoiceEnabled(false);
          voice.resumeContinuousListening();
        } else {
          if (localCmd.setVoiceEnabled === true) setVoiceEnabled(true);
          void voice.speak(localCmd.reply, localCmd.expression || 'happy', {
            preferInstant: voiceEngine === 'browser',
          });
        }
        if (localCmd.autoOpenUrl) {
          try {
            const parsed = new URL(localCmd.autoOpenUrl);
            if (parsed.protocol === 'https:') {
              const a = document.createElement('a');
              a.href = parsed.toString();
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              a.style.display = 'none';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            }
          } catch {
            // Keep backup link button visible if browser blocks auto-open
          }
        }
        return;
      }

      const backupSources = localCmd.extraSources || [];

      // If user woke Tara with a command/question, switch to GREETING and say ack immediately
      let ackPromise: Promise<void> | null = null;
      if (meta?.wokeUp) {
        setExpression('happy');
        flashAnimState('GREETING', 3200);
        ackPromise = voice.speakInstant(getBossAck(rawText, language, userName));
      } else {
        setExpression('thinking');
        setManualAnimState('THINKING');
      }

      setIsThinking(true);

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 16000);

      try {
        const contextSnapshot = {
          mayaHome: mayaDevices.map((d) => ({
            id: d.id,
            name: d.name,
            power: d.power,
            value: d.value,
            mode: d.mode,
          })),
          currentApp: deviceState.currentApp,
          phoneSettings: deviceState.settings,
          visibleScreenElements: getScreenElementsForApp(deviceState.currentApp).map((e) => ({
            label: e.label,
            role: e.role,
          })),
        };

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message: clean,
            history: messages.slice(meta ? -4 : -6).map((m) => ({ role: m.role, text: m.text })),
            language: isBengaliInput(rawText, language) ? 'bengali' : language,
            personality,
            userName: userName.trim() || 'Boss',
            contextSnapshot,
            fastMode: Boolean(meta),
          }),
        });
        window.clearTimeout(timeoutId);

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not reach Tara AI right now.');

        const nextExp = (data.expression || 'neutral') as AvatarExpression;
        setExpression(nextExp);

        const actions: ToolActionEvent[] = Array.isArray(data.actions) ? data.actions : [];
        if (actions.length > 0) dispatchToolActions(actions);

        const sources = Array.isArray(data.sources) ? [...data.sources] : [];
        // Merge direct backup Google/YouTube links from local command parser
        for (const extra of backupSources) {
          if (!sources.some((s: { url?: string }) => s.url === extra.url)) {
            sources.unshift(extra);
          }
        }
        // Also ensure open_app tool actions for known web apps carry a clickable link
        for (const act of actions) {
          if (act.type === 'device' && act.payload.action === 'open_app') {
            const name = String(act.payload.appName || '').toLowerCase();
            const map: Record<string, string> = {
              youtube: 'https://www.youtube.com',
              google: 'https://www.google.com',
              chrome: 'https://www.google.com',
              whatsapp: 'https://web.whatsapp.com',
              spotify: 'https://open.spotify.com',
              maps: 'https://www.google.com/maps',
              instagram: 'https://www.instagram.com',
              facebook: 'https://www.facebook.com',
            };
            const url = map[name];
            if (url && !sources.some((s: { url?: string }) => s.url === url)) {
              sources.unshift({ url, title: `Open ${String(act.payload.appName)}` });
            }
          }
        }

        const taraMsg: ChatMessage = {
          id: `t_${Date.now()}`,
          role: 'tara',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          expression: nextExp,
          actions,
          sources,
        };
        setMessages((prev) => [...prev, taraMsg]);
        if (nextExp === 'happy' || nextExp === 'flirty') {
          flashAnimState('HAPPY', 3600);
        } else if (nextExp === 'thinking') {
          flashAnimState('THINKING', 2500);
        } else {
          setManualAnimState('IDLE');
        }
        if (ackPromise) {
          await ackPromise;
        }
        void voice.speak(data.reply, nextExp, {
          preferInstant: voiceEngine === 'browser',
        });
      } catch (err) {
        window.clearTimeout(timeoutId);
        const isAbort = err instanceof Error && err.name === 'AbortError';
        const callName = userName.trim() || 'Boss';
        const errText = isAbort
          ? language === 'hindi'
            ? `${callName}, इंटरनेट रिस्पॉन्स धीमा था। कृपया फिर से बोलें।`
            : language === 'bengali'
              ? `${callName}, ইন্টারনেট রেসপন্স ধীর ছিল। আবার বলো।`
              : `${callName}, the internet response took too long. Please try again.`
          : err instanceof Error
            ? err.message
            : 'Something went wrong while replying.';
        setExpression('caring');
        setManualAnimState('IDLE');
        const fallbackSources =
          backupSources.length > 0
            ? backupSources
            : [{ url: `https://www.google.com/search?q=${encodeURIComponent(clean)}`, title: `Search Google` }];
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'tara',
            text: errText,
            timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            isError: true,
            sources: fallbackSources,
          },
        ]);
        void voice.speakInstant(errText);
        voice.resumeContinuousListening();
      } finally {
        setIsThinking(false);
      }
    },
    [
      deviceState,
      dispatchToolActions,
      flashAnimState,
      glowLightOn,
      language,
      mayaDevices,
      messages,
      openPhoneApp,
      personality,
      startCall,
      telemetry,
      updateMayaDevice,
      updatePhoneSettings,
      userName,
      voice,
      voiceEnabled,
      voiceEngine,
    ]
  );

  sendMessageRef.current = handleSendMessage;

  // Compute live 7-state Anime TARA animation state
  const activeAnimState: TaraAnimState = voice.isListening
    ? 'LISTENING'
    : isThinking
      ? 'THINKING'
      : voice.isSpeaking
        ? manualAnimState === 'GREETING' || manualAnimState === 'GOODBYE'
          ? manualAnimState
          : 'SPEAKING'
        : manualAnimState;

  // Keep expression responsive while listening
  useEffect(() => {
    if (voice.isListening) setExpression('listening');
  }, [voice.isListening]);

  const livingLight = mayaDevices.find((d) => d.id === 'living-light');
  const ambientBrightness = livingLight?.power ? (livingLight.value ?? 80) : 12;
  const lastTaraMessage = [...messages].reverse().find((m) => m.role === 'tara');

  const handleStopAll = useCallback(() => {
    voice.stopSpeaking();
    voice.stopListening();
    setManualAnimState('IDLE');
  }, [voice]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F6F3EF] text-[#1C1917] dark:bg-[#09080C] dark:text-[#F5F2EE]">
      {/* Strict 3-Zone Single-Row Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#1C1917]/8 bg-white px-5 dark:border-white/8 dark:bg-[#0B0A0F]">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="font-display text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 dark:text-[#F5F2EE]"
        >
          TARA AI 2.0
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#1C1917] dark:text-white'
                    : 'text-[#6B625B] hover:text-[#1C1917] dark:text-[#A39A96] dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#BE4C63]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          type="button"
          onClick={voice.toggleListening}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            voice.isListening
              ? 'bg-[#BE4C63] text-white'
              : 'bg-[#1C1917] text-white hover:opacity-90 dark:bg-[#BE4C63]'
          }`}
        >
          {voice.isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          <span>{voice.isListening ? 'Tap to Stop' : 'Speak'}</span>
        </button>
      </header>

      {/* Clean Full-App Viewport: Full-Screen Voice Girl on Home, Focused Panels on Tabs */}
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section
          className={`relative shrink-0 transition-all duration-300 ${
            activeTab === 'home'
              ? 'h-full w-full flex-1'
              : 'hidden lg:block lg:h-full lg:w-[34%] xl:w-[32%] lg:border-r lg:border-[#1C1917]/8 dark:lg:border-white/8'
          }`}
        >
          <TaraStage
            userName={userName}
            telemetry={telemetry}
            avatarStyle={avatarStyle}
            onAvatarStyleChange={setAvatarStyle}
            characterId={characterId}
            onCharacterChange={setCharacterId}
            glowLightOn={glowLightOn}
            onToggleGlowLight={() => setGlowLightOn((v) => !v)}
            glowColor={glowColor}
            animState={activeAnimState}
            onAnimStateChange={(st) => {
              flashAnimState(st, st === 'IDLE' ? 0 : 4200);
              if (st === 'GREETING') {
                setExpression('happy');
                void voice.speak(getHelloTaraGreeting('', language, userName), 'happy');
              } else if (st === 'GOODBYE') {
                setExpression('caring');
              } else if (st === 'HAPPY') {
                setExpression('happy');
              } else if (st === 'THINKING') {
                setExpression('thinking');
              }
            }}
            expression={expression}
            onExpressionChange={setExpression}
            cameraPreset={cameraPreset}
            onCameraPresetChange={setCameraPreset}
            language={language}
            onLanguageChange={setLanguage}
            personality={personality}
            onPersonalityChange={setPersonality}
            lipSyncRef={lipSyncRef}
            isSpeaking={voice.isSpeaking}
            isListening={voice.isListening}
            isThinking={isThinking}
            liveTranscript={voice.liveTranscript}
            micError={voice.micError}
            onClearMicError={voice.clearMicError}
            lastReplyText={lastTaraMessage?.text || ''}
            lastReplySources={lastTaraMessage?.sources || []}
            lastReplyIsError={Boolean(lastTaraMessage?.isError)}
            onReplayLast={() => {
              if (lastTaraMessage) {
                void voice.speak(lastTaraMessage.text, lastTaraMessage.expression || 'happy', {
                  forceCloud: voiceEngine !== 'browser',
                });
              }
            }}
            onToggleMic={voice.toggleListening}
            onStopAll={handleStopAll}
            continuousMode={voice.continuousMode}
            wakeState={voice.wakeState}
            onToggleContinuous={(startInStandby) => {
              const turningOn = !voice.continuousMode;
              setGlowLightOn(turningOn);
              voice.toggleContinuousMode(startInStandby);
            }}
            onPutToSleep={() => {
              flashAnimState('GOODBYE', 2800);
              voice.putToSleep();
            }}
            onWakeNow={() => {
              setGlowLightOn(true);
              voice.wakeNow();
              setExpression('happy');
              flashAnimState('GREETING', 4200);
              void voice.speak(getHelloTaraGreeting('', language, userName), 'happy');
            }}
            voiceEnabled={voiceEnabled}
            onToggleVoice={() => {
              if (voiceEnabled) voice.stopSpeaking();
              setVoiceEnabled((v) => !v);
            }}
            darkMode={deviceState.settings.darkMode}
            mayaLightingMood={mayaScene}
            compact={activeTab !== 'home'}
            ambientLightBrightness={ambientBrightness}
          />
        </section>

        {/* Secondary App Screens (History / Settings / Connected Tools) */}
        {activeTab !== 'home' && (
          <section className="min-h-0 flex-1 overflow-hidden">
            {activeTab === 'history' && (
              <ChatPanel
                messages={messages}
                isThinking={isThinking}
                onReplayVoice={(msg) => void voice.speak(msg.text, msg.expression || 'neutral')}
                onResetChat={() => {
                  voice.stopSpeaking();
                  setMessages(INITIAL_MESSAGES);
                  setExpression('happy');
                  flashAnimState('IDLE');
                }}
                onNavigateAction={(act) => {
                  if (act.type === 'maya_home') setActiveTab('maya-home');
                  else if (act.type === 'device' || act.type === 'screen') setActiveTab('device');
                }}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPanel
                userName={userName}
                onUserNameChange={(name) => setUserName(name.trim() || 'Boss')}
                avatarStyle={avatarStyle}
                onAvatarStyleChange={setAvatarStyle}
                characterId={characterId}
                onCharacterChange={setCharacterId}
                glowLightOn={glowLightOn}
                onToggleGlowLight={() => setGlowLightOn((v) => !v)}
                glowColor={glowColor}
                onGlowColorChange={setGlowColor}
                language={language}
                onLanguageChange={setLanguage}
                personality={personality}
                onPersonalityChange={setPersonality}
                voiceEngine={voiceEngine}
                onVoiceEngineChange={setVoiceEngine}
                voiceSettings={voiceSettings}
                onVoiceSettingsChange={(patch) =>
                  setVoiceSettings((prev) => ({ ...prev, ...patch }))
                }
                onTestVoice={() => {
                  const sample = getVoiceSampleText(language, userName);
                  setExpression('happy');
                  flashAnimState('HAPPY', 3600);
                  void voice.speak(sample, 'happy', {
                    forceCloud: voiceEngine !== 'browser',
                  });
                }}
                voiceEnabled={voiceEnabled}
                onToggleVoice={() => {
                  if (voiceEnabled) voice.stopSpeaking();
                  setVoiceEnabled((v) => !v);
                }}
                darkMode={deviceState.settings.darkMode}
                onToggleDarkMode={() =>
                  updatePhoneSettings({ darkMode: !deviceState.settings.darkMode })
                }
                locationLabel={telemetry.locationLabel}
                onRefreshLocation={telemetry.refreshLocation}
                onNavigateTab={setActiveTab}
                onOpenFreeLicense={onOpenFreeLicense}
              />
            )}

            {activeTab === 'maya-home' && (
              <MayaHomePanel
                devices={mayaDevices}
                activeScene={mayaScene}
                onApplyScene={applyMayaScene}
                onUpdateDevice={updateMayaDevice}
                onAskTara={(cmd) => {
                  setActiveTab('home');
                  void handleSendMessage(cmd);
                }}
              />
            )}

            {activeTab === 'device' && (
              <DevicePanel
                device={deviceState}
                onUpdateSettings={updatePhoneSettings}
                onOpenApp={openPhoneApp}
                onStartCall={startCall}
                onEndCall={endCall}
                onToggleCallMute={() =>
                  setDeviceState((prev) =>
                    prev.activeCall
                      ? { ...prev, activeCall: { ...prev.activeCall, muted: !prev.activeCall.muted } }
                      : prev
                  )
                }
                onSendWhatsApp={sendWhatsApp}
                onToggleInspector={() =>
                  setDeviceState((prev) => ({ ...prev, showInspector: !prev.showInspector }))
                }
                onTapElement={triggerScreenTap}
                onAskTara={(cmd) => {
                  setActiveTab('home');
                  void handleSendMessage(cmd);
                }}
              />
            )}

            {activeTab === 'live-pulse' && (
              <LivePulsePanel
                language={language}
                onSpeakSummary={(txt) => void voice.speak(txt, 'neutral')}
              />
            )}

            {activeTab === 'studio' && (
              <StudioPanel
                items={studioItems}
                language={language}
                onAddItem={(item) => setStudioItems((prev) => [item, ...prev])}
                onSendDraftToWhatsApp={(text) => {
                  sendWhatsApp('Contact', text.slice(0, 260));
                  setActiveTab('device');
                }}
              />
            )}
          </section>
        )}
      </main>

      {/* Clean Mobile Bottom Bar: Home · History · Settings */}
      <nav className="flex h-14 shrink-0 items-center justify-around border-t border-[#1C1917]/8 bg-white md:hidden dark:border-white/8 dark:bg-[#0B0A0F]">
        {(
          [
            ['home', 'Home', Home],
            ['history', 'History', History],
            ['settings', 'Settings', Settings],
          ] as Array<[AppTab, string, typeof Home]>
        ).map(([id, label, Icon]) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#BE4C63] dark:text-[#F49CAE]'
                  : 'text-[#6B625B] dark:text-[#A39A96]'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function isFreeLicenseLocation(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/free-license' ||
    window.location.pathname.startsWith('/free-license/') ||
    window.location.hash.includes('free-license')
  );
}

export default function App() {
  const [showFreeLicense, setShowFreeLicense] = useState<boolean>(() => isFreeLicenseLocation());
  const [licenseStatus, setLicenseStatus] = useState<'checking' | 'locked' | 'unlocked'>('checking');

  useEffect(() => {
    const syncRoute = () => setShowFreeLicense(isFreeLicenseLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const stored = loadStoredUnlock();
    if (!stored) {
      setLicenseStatus('locked');
      return;
    }
    void verifyStoredLicense().then((status) => {
      if (!active) return;
      if (status === 'valid' || status === 'offline') {
        setLicenseStatus('unlocked');
      } else {
        setLicenseStatus('locked');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const navigateToFreeLicense = useCallback(() => {
    if (window.location.hash !== '#/free-license') {
      window.location.hash = '#/free-license';
    }
    setShowFreeLicense(true);
  }, []);

  const navigateToTara = useCallback(() => {
    if (window.location.pathname.startsWith('/free-license')) {
      window.history.pushState({}, '', '/');
    } else if (window.location.hash.includes('free-license')) {
      window.history.pushState({}, '', window.location.pathname + window.location.search);
    }
    setShowFreeLicense(false);
  }, []);

  if (showFreeLicense) {
    return <FreeLicenseApp onBack={navigateToTara} />;
  }

  if (licenseStatus === 'checking') {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-black">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-white/75" />
      </div>
    );
  }

  if (licenseStatus === 'locked') {
    return <LicenseGate onUnlocked={() => setLicenseStatus('unlocked')} />;
  }

  return <TaraMainApp onOpenFreeLicense={navigateToFreeLicense} />;
}

