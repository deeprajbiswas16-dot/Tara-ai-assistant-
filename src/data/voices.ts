import type {
  LanguageMode,
  StudioVoiceName,
  VoiceSettings,
  VoiceStylePreset,
} from '../types';

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  studioVoice: 'Kore',
  voiceStyle: 'sweet',
  pitch: 1.08,
  rate: 1.0,
  browserVoiceURI: '',
};

export const STUDIO_VOICES: Array<{
  id: StudioVoiceName;
  label: string;
  vibe: string;
  accent: string;
}> = [
  { id: 'Kore', label: 'Kore (Girl)', vibe: 'Real Female · Soft & Warm', accent: '#F45B7A' },
  { id: 'Zephyr', label: 'Zephyr (Girl)', vibe: 'Sweet Female · Bright & Airy', accent: '#38BDF8' },
  { id: 'Puck', label: 'Puck (Boy)', vibe: 'Lively & Playful', accent: '#F59E0B' },
  { id: 'Charon', label: 'Charon (Boy)', vibe: 'Calm & Smooth', accent: '#A78BFA' },
  { id: 'Fenrir', label: 'Fenrir (Boy)', vibe: 'Bold & Deep', accent: '#FB7185' },
];

export const VOICE_STYLE_PRESETS: Array<{
  id: VoiceStylePreset;
  label: string;
  hint: string;
  defaultPitch: number;
  defaultRate: number;
}> = [
  { id: 'sweet', label: 'Sweet', hint: 'Warm & gentle', defaultPitch: 1.06, defaultRate: 1.02 },
  { id: 'cute', label: 'Cute Anime', hint: 'Light & expressive', defaultPitch: 1.18, defaultRate: 1.06 },
  { id: 'soft', label: 'Soft Whisper', hint: 'Soothing & calm', defaultPitch: 1.02, defaultRate: 0.92 },
  { id: 'energetic', label: 'Energetic', hint: 'Cheerful & fast', defaultPitch: 1.12, defaultRate: 1.14 },
  { id: 'caring', label: 'Caring', hint: 'Tender & comforting', defaultPitch: 1.0, defaultRate: 0.95 },
  { id: 'playful', label: 'Playful', hint: 'Teasing & charming', defaultPitch: 1.1, defaultRate: 1.06 },
  { id: 'formal', label: 'Smart AI', hint: 'Crisp & clear', defaultPitch: 1.0, defaultRate: 1.02 },
  { id: 'calm', label: 'Deep Calm', hint: 'Relaxed & steady', defaultPitch: 0.9, defaultRate: 0.94 },
];

export function getVoiceSampleText(language: LanguageMode, userName: string): string {
  const name = userName.trim() || 'Boss';
  if (language === 'bengali') {
    return `হ্যালো ${name}! আমি তারা, আমার নতুন আওয়াজ কেমন লাগছে?`;
  }
  if (language === 'hindi') {
    return `हेलो ${name}! मैं तारा हूँ, मेरी यह नई आवाज़ आपको कैसी लगी?`;
  }
  if (language === 'english') {
    return `Hello ${name}! I am TARA. How do you like this new voice?`;
  }
  return `Hello ${name}! Main TARA hoon, meri yeh nayi awaaz aapko kaisi lagi?`;
}
