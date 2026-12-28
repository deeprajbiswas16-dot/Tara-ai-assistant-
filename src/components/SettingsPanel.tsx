import { useEffect, useState } from 'react';
import {
  Check,
  Globe,
  Home,
  KeyRound,
  Lightbulb,
  MapPin,
  Mic,
  Moon,
  Palette,
  Play,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sun,
  User,
  Volume2,
} from 'lucide-react';
import { ANIME_CHARACTERS, GLOW_COLOR_OPTIONS, type AnimeCharacterDef } from '../data/characters';
import { DEFAULT_VOICE_SETTINGS, STUDIO_VOICES, VOICE_STYLE_PRESETS } from '../data/voices';
import type {
  AnimeCharacterId,
  AppTab,
  AvatarStyle,
  GlowColorMode,
  LanguageMode,
  PersonalityMode,
  VoiceEngineMode,
  VoiceSettings,
} from '../types';
import { useCutoutPreviewUrl } from '../utils/cutoutAvatar';

function CharacterCard({
  character,
  selected,
  onSelect,
}: {
  character: AnimeCharacterDef;
  selected: boolean;
  onSelect: () => void;
}) {
  const previewSrc = useCutoutPreviewUrl(character.imageUrl);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative flex flex-col items-center overflow-hidden rounded-2xl border p-2 transition-all ${
        selected
          ? 'border-white/50 bg-[#050508] ring-2 ring-[#F45B7A]/70'
          : 'border-[#1C1917]/12 bg-[#0D0C12] hover:border-white/30 dark:border-white/10 dark:bg-[#050508]'
      }`}
    >
      {/* Subtle aura behind cutout preview when selected */}
      <div
        className="relative flex h-28 w-full items-end justify-center overflow-hidden rounded-xl"
        style={{
          background: selected
            ? `radial-gradient(circle at 50% 45%, rgba(${character.accentRgb.join(',')},0.34), rgba(5,5,8,0.95) 75%)`
            : 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.06), rgba(5,5,8,0.95) 80%)',
        }}
      >
        {previewSrc ? (
          <img
            src={previewSrc}
            alt={character.name}
            referrerPolicy="no-referrer"
            className="h-full w-auto object-contain object-bottom transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="mb-10 h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-white/70" />
        )}
        {selected && (
          <span
            className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: character.accentHex }}
          >
            <Check className="h-3 w-3" />
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs font-semibold text-white whitespace-nowrap">{character.name}</p>
      <p className="text-[10px] text-[#A89E9A] whitespace-nowrap">{character.tagline}</p>
    </button>
  );
}

interface SettingsPanelProps {
  userName: string;
  onUserNameChange: (name: string) => void;
  avatarStyle: AvatarStyle;
  onAvatarStyleChange: (style: AvatarStyle) => void;
  characterId: AnimeCharacterId;
  onCharacterChange: (id: AnimeCharacterId) => void;
  glowLightOn: boolean;
  onToggleGlowLight: () => void;
  glowColor: GlowColorMode;
  onGlowColorChange: (color: GlowColorMode) => void;
  language: LanguageMode;
  onLanguageChange: (lang: LanguageMode) => void;
  personality: PersonalityMode;
  onPersonalityChange: (mode: PersonalityMode) => void;
  voiceEngine: VoiceEngineMode;
  onVoiceEngineChange: (engine: VoiceEngineMode) => void;
  voiceSettings: VoiceSettings;
  onVoiceSettingsChange: (patch: Partial<VoiceSettings>) => void;
  onTestVoice: (overrideSettings?: VoiceSettings) => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  locationLabel: string;
  onRefreshLocation: () => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenFreeLicense?: () => void;
}

export function SettingsPanel({
  userName,
  onUserNameChange,
  avatarStyle,
  onAvatarStyleChange,
  characterId,
  onCharacterChange,
  glowLightOn,
  onToggleGlowLight,
  glowColor,
  onGlowColorChange,
  language,
  onLanguageChange,
  personality,
  onPersonalityChange,
  voiceEngine,
  onVoiceEngineChange,
  voiceSettings,
  onVoiceSettingsChange,
  onTestVoice,
  voiceEnabled,
  onToggleVoice,
  darkMode,
  onToggleDarkMode,
  locationLabel,
  onRefreshLocation,
  onNavigateTab,
  onOpenFreeLicense,
}: SettingsPanelProps) {
  const [nameDraft, setNameDraft] = useState(userName);
  const [savedNotice, setSavedNotice] = useState(false);
  const [deviceVoices, setDeviceVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    setNameDraft(userName);
  }, [userName]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const seen = new Set<string>();
      const unique = window.speechSynthesis.getVoices().filter((v) => {
        const sig = `${v.voiceURI}|${v.lang}|${v.name}`;
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
      });
      setDeviceVoices(unique);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim() || 'Boss';
    onUserNameChange(cleaned);
    setNameDraft(cleaned);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="tara-scroll h-full overflow-y-auto bg-[#F6F3EF] p-5 md:p-7 dark:bg-[#0B0A0F]">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Identity Header */}
        <div className="border-b border-[#1C1917]/10 pb-5 dark:border-white/10">
          <p className="text-xs font-medium text-[#BE4C63] dark:text-[#F49CAE]">TARA AI WORLD</p>
          <h2 className="font-display mt-1 text-2xl font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
            TARA AI 2.0 Settings
          </h2>
          <p className="mt-1.5 text-sm text-[#6B625B] dark:text-[#A89E9A]">
            Virtual Anime AI Assistant · Developed by{' '}
            <span className="font-semibold text-[#1C1917] dark:text-[#F5F2EE]">Deepraj</span>
          </p>
        </div>

        {/* Your Name (TARA calls you by this name!) */}
        <section className="space-y-3 border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
            <User className="h-4 w-4 text-[#BE4C63]" />
            <span>Your Name (What should TARA call you?)</span>
          </div>
          <form onSubmit={handleSaveName} className="flex items-center gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={32}
              placeholder="Enter your name (e.g. Deepraj, Rahul, Priya)"
              className="min-w-0 flex-1 rounded-xl border border-[#1C1917]/12 bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#8E847E] focus:border-[#BE4C63] focus:outline-none dark:border-white/12 dark:bg-[#15131A] dark:text-[#F5F2EE] dark:placeholder:text-[#7D747A]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#BE4C63] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#A63E53] whitespace-nowrap shrink-0"
            >
              {savedNotice ? <Check className="h-3.5 w-3.5" /> : null}
              <span>{savedNotice ? 'Saved' : 'Save Name'}</span>
            </button>
          </form>
          <p className="text-xs text-[#6B625B] dark:text-[#9A908C]">
            TARA will greet you and speak to you as{' '}
            <span className="font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
              “{userName || 'Boss'}”
            </span>
            .
          </p>
        </section>

        {/* Character Avatar Gallery (No-Background Cutouts) */}
        <section className="space-y-4 border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
              <User className="h-4 w-4 text-[#BE4C63]" />
              <span>Choose Your Girl (Anime Gallery)</span>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#1C1917]/8 p-0.5 dark:bg-white/8">
              {(
                [
                  ['anime', 'Anime'],
                  ['real', 'Real'],
                  ['3d', '3D'],
                ] as Array<[AvatarStyle, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onAvatarStyleChange(id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    avatarStyle === id
                      ? 'bg-[#BE4C63] text-white'
                      : 'text-[#524943] hover:text-[#1C1917] dark:text-[#CFC6C2] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
            {ANIME_CHARACTERS.map((ch) => (
              <CharacterCard
                key={ch.id}
                character={ch}
                selected={avatarStyle === 'anime' && characterId === ch.id}
                onSelect={() => {
                  onAvatarStyleChange('anime');
                  onCharacterChange(ch.id);
                }}
              />
            ))}
          </div>

          {/* Stage Glow Light Control */}
          <div className="rounded-2xl border border-[#1C1917]/10 bg-white p-3.5 dark:border-white/10 dark:bg-[#121016]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                    glowLightOn
                      ? 'bg-[#BE4C63]/20 text-[#F45B7A]'
                      : 'bg-[#1C1917]/8 text-[#6B625B] dark:bg-white/8 dark:text-[#9A908C]'
                  }`}
                >
                  <Lightbulb className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                    Stage Glow Light
                  </p>
                  <p className="text-xs text-[#6B625B] dark:text-[#9A908C]">
                    Lights up automatically when Start is turned ON
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleGlowLight}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  glowLightOn
                    ? 'bg-[#BE4C63] text-white'
                    : 'bg-[#1C1917]/10 text-[#4A433D] dark:bg-white/10 dark:text-[#CFC6C2]'
                }`}
              >
                {glowLightOn ? 'Light ON' : 'Light OFF'}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {GLOW_COLOR_OPTIONS.map((opt) => {
                const active = glowColor === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onGlowColorChange(opt.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#BE4C63] bg-[#BE4C63]/15 text-[#1C1917] dark:text-white'
                        : 'border-[#1C1917]/10 bg-transparent text-[#524943] hover:border-[#BE4C63]/40 dark:border-white/10 dark:text-[#CFC6C2]'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ background: opt.swatch }}
                    />
                    <span className="whitespace-nowrap">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Voice Language */}
        <section className="space-y-3 border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
            <Globe className="h-4 w-4 text-[#BE4C63]" />
            <span>Voice Language</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['bengali', 'বাংলা'],
                ['hindi', 'हिंदी'],
                ['hinglish', 'Hinglish'],
                ['english', 'English'],
              ] as Array<[LanguageMode, string]>
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => onLanguageChange(code)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  language === code
                    ? 'border-[#BE4C63] bg-[#BE4C63] text-white'
                    : 'border-[#1C1917]/10 bg-white text-[#4A433D] hover:border-[#BE4C63]/50 dark:border-white/10 dark:bg-[#1C191E] dark:text-[#D5CBC6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Complete Voice Studio: 5 AI Voices, 8 Tone Styles, Pitch/Speed & Device Voices */}
        <section className="space-y-4 border-b border-[#1C1917]/8 pb-6 dark:border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
              <Volume2 className="h-4 w-4 text-[#BE4C63]" />
              <span>Voice Studio (Many Voices)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onTestVoice(voiceSettings)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1917] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:opacity-90 dark:bg-white/14 dark:hover:bg-white/22"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>Test Voice</span>
              </button>
              <button
                type="button"
                onClick={onToggleVoice}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  voiceEnabled
                    ? 'bg-[#BE4C63] text-white'
                    : 'bg-[#1C1917]/10 text-[#524943] dark:bg-white/10 dark:text-[#CFC6C2]'
                }`}
              >
                {voiceEnabled ? 'Voice On' : 'Muted'}
              </button>
            </div>
          </div>

          {/* 5 Studio AI Voices */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B625B] dark:text-[#A39A96]">
              AI Studio Voice
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {STUDIO_VOICES.map((v) => {
                const active = voiceSettings.studioVoice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      onVoiceSettingsChange({ studioVoice: v.id });
                    }}
                    className={`rounded-xl border p-2.5 text-left transition-all ${
                      active
                        ? 'border-white/40 bg-[#181520] text-white ring-1 ring-[#F45B7A]/70'
                        : 'border-[#1C1917]/10 bg-white text-[#4A433D] hover:border-[#BE4C63]/50 dark:border-white/10 dark:bg-[#121016] dark:text-[#CFC6C2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: v.accent }}
                      />
                      {active && <Check className="h-3 w-3 text-[#F49CAE]" />}
                    </div>
                    <p className="mt-1.5 text-xs font-semibold whitespace-nowrap">{v.label}</p>
                    <p
                      className={`text-[10px] whitespace-nowrap ${
                        active ? 'text-white/75' : 'text-[#6B625B] dark:text-[#9A908C]'
                      }`}
                    >
                      {v.vibe}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8 Tone / Style Presets */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B625B] dark:text-[#A39A96]">
              Voice Tone &amp; Style
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {VOICE_STYLE_PRESETS.map((preset) => {
                const active = voiceSettings.voiceStyle === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onVoiceSettingsChange({
                        voiceStyle: preset.id,
                        pitch: preset.defaultPitch,
                        rate: preset.defaultRate,
                      })
                    }
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-[#BE4C63] bg-[#BE4C63]/14 text-[#1C1917] dark:bg-[#BE4C63]/22 dark:text-white'
                        : 'border-[#1C1917]/10 bg-white text-[#4A433D] hover:border-[#BE4C63]/40 dark:border-white/10 dark:bg-[#121016] dark:text-[#CFC6C2]'
                    }`}
                  >
                    <p className="text-xs font-semibold whitespace-nowrap">{preset.label}</p>
                    <p className="text-[10px] text-[#6B625B] dark:text-[#9A908C]">{preset.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pitch & Speed Sliders */}
          <div className="rounded-2xl border border-[#1C1917]/10 bg-white p-3.5 space-y-3 dark:border-white/10 dark:bg-[#121016]">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                Fine-Tune Pitch &amp; Speed
              </p>
              <button
                type="button"
                onClick={() =>
                  onVoiceSettingsChange({
                    pitch: DEFAULT_VOICE_SETTINGS.pitch,
                    rate: DEFAULT_VOICE_SETTINGS.rate,
                  })
                }
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B625B] hover:text-[#BE4C63] dark:text-[#9A908C]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <div className="flex items-center justify-between text-xs text-[#524943] dark:text-[#CFC6C2]">
                  <span>Pitch (आवाज़ पतली / गहरी)</span>
                  <span className="font-mono-num font-semibold text-[#BE4C63] dark:text-[#F49CAE]">
                    {voiceSettings.pitch.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.02}
                  value={voiceSettings.pitch}
                  onChange={(e) => onVoiceSettingsChange({ pitch: Number(e.target.value) })}
                  className="w-full accent-[#BE4C63]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex items-center justify-between text-xs text-[#524943] dark:text-[#CFC6C2]">
                  <span>Speed (धीरे / तेज़)</span>
                  <span className="font-mono-num font-semibold text-[#BE4C63] dark:text-[#F49CAE]">
                    {voiceSettings.rate.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.02}
                  value={voiceSettings.rate}
                  onChange={(e) => onVoiceSettingsChange({ rate: Number(e.target.value) })}
                  className="w-full accent-[#BE4C63]"
                />
              </label>
            </div>
          </div>

          {/* Installed Device Voice Dropdown (Local/Browser Fallback & Instant Mode) */}
          <div className="space-y-1.5">
            <label
              htmlFor="tara-device-voice"
              className="block text-xs font-medium text-[#6B625B] dark:text-[#A39A96]"
            >
              Device Voice (for Instant Local Mode — {deviceVoices.length} available)
            </label>
            <select
              id="tara-device-voice"
              value={voiceSettings.browserVoiceURI}
              onChange={(e) => onVoiceSettingsChange({ browserVoiceURI: e.target.value })}
              className="w-full rounded-xl border border-[#1C1917]/12 bg-white px-3.5 py-2.5 text-xs text-[#1C1917] focus:border-[#BE4C63] focus:outline-none dark:border-white/12 dark:bg-[#121016] dark:text-[#F5F2EE]"
            >
              <option value="">Auto Best Female Voice</option>
              {deviceVoices.map((v, idx) => (
                <option key={`${v.voiceURI}-${v.lang}-${idx}`} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          {/* Voice Engine Mode */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                ['auto', 'Auto Real Audio', 'Web Audio sync + fast fallback'],
                ['studio', 'Studio AI Voice', 'Always use Gemini Studio TTS'],
                ['browser', 'Instant Local', 'Zero-lag device voice'],
              ] as Array<[VoiceEngineMode, string, string]>
            ).map(([id, title, desc]) => (
              <button
                key={id}
                type="button"
                onClick={() => onVoiceEngineChange(id)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  voiceEngine === id
                    ? 'border-[#BE4C63] bg-[#BE4C63]/10 text-[#1C1917] dark:bg-[#BE4C63]/20 dark:text-white'
                    : 'border-[#1C1917]/10 bg-white text-[#524943] hover:border-[#BE4C63]/50 dark:border-white/10 dark:bg-[#121016] dark:text-[#CFC6C2]'
                }`}
              >
                <p className="text-xs font-semibold whitespace-nowrap">{title}</p>
                <p className="mt-1 text-[11px] text-[#6B625B] dark:text-[#A39A96]">{desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Personality Vibe */}
        <section className="space-y-3 border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
            <Mic className="h-4 w-4 text-[#BE4C63]" />
            <span>Assistant Personality</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['balanced', 'sweet', 'caring', 'flirty'] as PersonalityMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onPersonalityChange(mode)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                  personality === mode
                    ? 'border-[#1C1917] bg-[#1C1917] text-white dark:border-[#F5F2EE] dark:bg-[#F5F2EE] dark:text-[#141214]'
                    : 'border-[#1C1917]/10 bg-white text-[#524943] hover:border-[#BE4C63]/40 dark:border-white/10 dark:bg-[#1C191E] dark:text-[#CFC6C2]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </section>

        {/* Theme & Location */}
        <section className="grid grid-cols-1 gap-3 border-b border-[#1C1917]/8 pb-5 sm:grid-cols-2 dark:border-white/8">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="flex items-center justify-between rounded-xl border border-[#1C1917]/10 bg-white px-4 py-3 text-left transition-colors hover:border-[#BE4C63]/50 dark:border-white/10 dark:bg-[#1C191E]"
          >
            <div>
              <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">Appearance</p>
              <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">
                {darkMode ? 'Dark Studio Mode' : 'Light Studio Mode'}
              </p>
            </div>
            {darkMode ? (
              <Moon className="h-4.5 w-4.5 text-[#F49CAE]" />
            ) : (
              <Sun className="h-4.5 w-4.5 text-[#BE4C63]" />
            )}
          </button>

          <button
            type="button"
            onClick={onRefreshLocation}
            className="flex items-center justify-between rounded-xl border border-[#1C1917]/10 bg-white px-4 py-3 text-left transition-colors hover:border-[#BE4C63]/50 dark:border-white/10 dark:bg-[#1C191E]"
          >
            <div>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                <MapPin className="h-3.5 w-3.5 text-[#BE4C63]" />
                <span>Location</span>
              </p>
              <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">{locationLabel}</p>
            </div>
            <RefreshCw className="h-4 w-4 text-[#6B625B] dark:text-[#A39A96]" />
          </button>
        </section>

        {/* Connected TARA Modules */}
        <section className="space-y-3">
          <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
            Connected Tools
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['maya-home', 'Maya Home', Home],
                ['device', 'Device', Smartphone],
                ['live-pulse', 'Live Pulse', Globe],
                ['studio', 'Studio', Palette],
              ] as Array<[AppTab, string, typeof Home]>
            ).map(([tab, label, Icon]) => (
              <button
                key={tab}
                type="button"
                onClick={() => onNavigateTab(tab)}
                className="flex items-center gap-2 rounded-xl border border-[#1C1917]/10 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#BE4C63] dark:border-white/10 dark:bg-[#1C191E] dark:text-[#F5F2EE]"
              >
                <Icon className="h-3.5 w-3.5 text-[#BE4C63]" />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            ))}
            {onOpenFreeLicense && (
              <button
                type="button"
                onClick={onOpenFreeLicense}
                className="flex items-center gap-2 rounded-xl border border-[#1C1917]/10 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#BE4C63] dark:border-white/10 dark:bg-[#1C191E] dark:text-[#F5F2EE]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#BE4C63]" />
                <span className="whitespace-nowrap">Free License</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
