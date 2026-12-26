export type AvatarExpression =
  | 'neutral'
  | 'happy'
  | 'flirty'
  | 'caring'
  | 'thinking'
  | 'listening'
  | 'surprised';

export type AvatarStyle = 'anime' | 'real' | '3d';

export type AnimeCharacterId = 'classic' | 'sakura' | 'nova' | 'meera' | 'luna';

export type GlowColorMode = 'auto' | 'rose' | 'cyan' | 'gold' | 'violet' | 'white';

export type TaraAnimState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'GREETING'
  | 'HAPPY'
  | 'GOODBYE';

export type WakeState = 'off' | 'standby' | 'awake' | 'listening' | 'speaking';

export type VoiceEngineMode = 'auto' | 'browser' | 'studio';

export type StudioVoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export type VoiceStylePreset =
  | 'sweet'
  | 'cute'
  | 'soft'
  | 'energetic'
  | 'caring'
  | 'playful'
  | 'formal'
  | 'calm';

export interface VoiceSettings {
  studioVoice: StudioVoiceName;
  voiceStyle: VoiceStylePreset;
  pitch: number;
  rate: number;
  browserVoiceURI: string;
}

export type CameraPreset = 'portrait' | 'closeup' | 'studio';

export type LanguageMode = 'bengali' | 'hinglish' | 'hindi' | 'english';

export type PersonalityMode = 'balanced' | 'sweet' | 'flirty' | 'caring';

export type AppTab =
  | 'home'
  | 'history'
  | 'settings'
  | 'maya-home'
  | 'device'
  | 'live-pulse'
  | 'studio';

export interface CitationSource {
  url: string;
  title?: string;
}

export interface ToolActionEvent {
  id: string;
  type: 'maya_home' | 'device' | 'screen' | 'expression';
  label: string;
  detail?: string;
  payload: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'tara';
  text: string;
  timestamp: string;
  expression?: AvatarExpression;
  actions?: ToolActionEvent[];
  sources?: CitationSource[];
  isError?: boolean;
}

export interface MayaDevice {
  id: string;
  name: string;
  room: string;
  category: 'light' | 'climate' | 'media' | 'security' | 'appliance';
  power: boolean;
  value?: number; // brightness %, target temp C, fan speed 1-5, volume %
  unit?: string;
  colorTemp?: 'warm' | 'neutral' | 'cool' | 'rose';
  mode?: string;
}

export type MayaScene = 'morning' | 'focus' | 'romantic' | 'movie' | 'night';

export interface PhoneApp {
  id: string;
  name: string;
  category: string;
  accent: string;
  summary: string;
}

export interface WhatsAppMessage {
  id: string;
  contact: string;
  text: string;
  sender: 'me' | 'them';
  time: string;
}

export interface ActiveCall {
  contact: string;
  phoneNumber: string;
  startedAt: number;
  muted: boolean;
  speaker: boolean;
}

export interface PhoneSettings {
  wifi: boolean;
  bluetooth: boolean;
  dnd: boolean;
  flashlight: boolean;
  airplane: boolean;
  batterySaver: boolean;
  darkMode: boolean;
  brightness: number;
  mediaVolume: number;
  ringVolume: number;
  alarmVolume: number;
}

export interface ScreenElement {
  id: string;
  label: string;
  role: string;
  bounds: { x: number; y: number; w: number; h: number }; // percentage 0-100
  hint: string;
}

export interface ScreenTapIndicator {
  id: string;
  x: number;
  y: number;
  label: string;
}

export interface DeviceState {
  currentApp: string;
  activeCall: ActiveCall | null;
  whatsappThreads: WhatsAppMessage[];
  settings: PhoneSettings;
  lastScreenAction: string;
  screenTap: ScreenTapIndicator | null;
  screenScrollOffset: number;
  showInspector: boolean;
}

export interface StudioItem {
  id: string;
  mode: 'website' | 'artwork' | 'draft';
  title: string;
  prompt: string;
  output: string;
  createdAt: string;
  meta?: string;
}

export interface LiveInfoResult {
  category: 'weather' | 'stocks' | 'search';
  query: string;
  summary: string;
  sources: CitationSource[];
  fetchedAt: string;
}
