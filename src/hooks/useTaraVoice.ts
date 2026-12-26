import { useCallback, useEffect, useRef, useState } from 'react';
import type { LipSyncState } from '../avatar/buildTaraAvatar';
import type {
  AvatarExpression,
  LanguageMode,
  VoiceEngineMode,
  VoiceSettings,
  WakeState,
} from '../types';

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{
    isFinal: boolean;
    [index: number]: { transcript: string };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface TranscriptMeta {
  wokeUp: boolean;
  rawText: string;
}

interface UseTaraVoiceOptions {
  language: LanguageMode;
  voiceEnabled: boolean;
  voiceEngine?: VoiceEngineMode;
  voiceSettings?: VoiceSettings;
  lipSyncRef: React.MutableRefObject<LipSyncState>;
  onTranscriptReady: (text: string, meta?: TranscriptMeta) => void;
  onWakeWord?: (rawText: string) => void;
  onSleepCommand?: () => void;
}

// Detect "Hello Tara" / "Hey Tara" in English, Hinglish, Hindi, or Bengali (with ASR fuzzy matches)
function parseWakeWord(raw: string): { matched: boolean; remainder: string } {
  const clean = raw.trim();
  const patterns = [
    /^(?:hey|hay|hi|hii+|hello+|halo|hallo|hlo|ok|okay|sun|suno|o|oye|are|arre)\s+(?:t[ae]ra|taraa|sara|zara|tahara)\b[,.:!?\s-]*(.*)/i,
    /^(?:हे|है|हेय|हाय|हेलो|हलो|हैलो|ओके|सुनो|ओ|अरे)\s*(?:तारा|तेरा|तरा)[\s,.:!?-]*(.*)/,
    /^(?:হেই|হাই|হ্যালো|হেলো|হালো|ওকে|ও|শোনো|আরে)\s*(?:তারা|তাড়া|তারাঁ)[\s,.:!?-]*(.*)/,
    /\b(?:hey|hello|hi|halo)\s+(?:t[ae]ra|taraa)\b[,.:!?\s-]*(.*)/i,
    /(?:^|[\s,])(?:तारा|তারা|তাড়া)[\s,.:!?-]*(.*)/,
  ];
  for (const re of patterns) {
    const m = clean.match(re);
    if (m) {
      return { matched: true, remainder: (m[1] || '').trim() };
    }
  }
  return { matched: false, remainder: clean };
}

function detectSpeechLang(text: string, fallback: LanguageMode): string {
  if (/[\u0980-\u09FF]/.test(text)) return 'bn-IN';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (fallback === 'bengali') return 'bn-IN';
  if (fallback === 'hindi') return 'hi-IN';
  if (fallback === 'english') return 'en-US';
  return 'en-IN';
}

function pickPreferredFemaleVoice(
  targetLang: string,
  preferredURI?: string
): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }
  const prefix = targetLang.slice(0, 2).toLowerCase();
  const maleReject =
    /\b(male|man|boy|bashkar|david|mark|george|daniel|james|ravi|madhur|hemant|prabhat|rishi|richard|guy|eric|jacob|andrew|brian|christopher|ryan|thomas|roger|steffan|alex|fred|jorge|arjun|kunal|amit|rahul|rohit|vikram|suresh|rajesh)\b|-b\b|-d\b|hi-in-x-hib|hi-in-x-hie|bn-in-x-bnb/i;
  const femaleHint =
    /female|woman|girl|tanishaa|nabanita|aditi|kavya|heera|neerja|priya|ananya|swara|lekha|veena|kalpana|shruti|isha|nisha|pooja|meera|samantha|karen|zira|aria|jenny|sonia|libby|natasha|ava|emma|allison|moira|tessa|fiona|google বাংলা|google हिन्दी|google uk english female|hi-in-x-hia|hi-in-x-hid|bn-in-x-bna|bn-in-x-bnd|wavenet-a|wavenet-c|neural2-a|neural2-c/i;
  const notMale = voices.filter((v) => !maleReject.test(v.name));
  return (
    notMale.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase() && femaleHint.test(v.name)) ||
    notMale.find((v) => v.lang.toLowerCase().startsWith(prefix) && femaleHint.test(v.name)) ||
    notMale.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    notMale.find((v) => femaleHint.test(v.name)) ||
    notMale[0] ||
    voices[0]
  );
}

function isSleepPhrase(raw: string): boolean {
  return /\b(go to sleep|sleep now|bye tara|good ?night tara|so jao|so ja|ghumao|chup ho jao|standby)\b|সো যাও|ঘুমাও|বাই তারা/i.test(
    raw
  );
}

// Android APK WebViews expose webkitSpeechRecognition but lack Chrome's speech backend,
// which always fails with ev.error === 'network'. Detect WebView upfront so APK users
// go straight to reliable MediaRecorder + /api/transcribe with zero error flash.
function detectLikelyWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /;\s*wv\)|WebView|Android.*Version\/\d+\.\d+/i.test(ua);
}

function pickSupportedAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

// Soft pleasant rose-bell chime played when "Hey Tara" wakes her up
function playWakeChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880.0]; // D5 -> A5 warm fifth
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.09 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.4);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // ignore chime error if audio blocked
  }
}

export function useTaraVoice({
  language,
  voiceEnabled,
  voiceEngine = 'auto',
  voiceSettings,
  lipSyncRef,
  onTranscriptReady,
  onWakeWord,
  onSleepCommand,
}: UseTaraVoiceOptions) {
  const activeVoiceName = voiceSettings?.studioVoice ?? 'Kore';
  const activeVoiceStyle = voiceSettings?.voiceStyle ?? 'sweet';
  const activePitch = voiceSettings?.pitch ?? 1.08;
  const activeRate = voiceSettings?.rate ?? 1.0;
  const activeBrowserURI = voiceSettings?.browserVoiceURI ?? '';
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const [wakeState, setWakeState] = useState<WakeState>('off');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micError, setMicError] = useState('');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const rafRef = useRef<number>(0);
  const synthTimerRef = useRef<number>(0);
  const synthWatchdogRef = useRef<number>(0);
  const silenceTimerRef = useRef<number>(0);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const restartTimerRef = useRef<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const vadCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number>(0);
  const discardRecordingRef = useRef(false);
  const recordedChunksRef = useRef<Blob[]>([]);
  const networkErrCountRef = useRef(0);
  const useCloudSttRef = useRef<boolean>(detectLikelyWebView());
  const isTranscribingRef = useRef(false);

  const continuousRef = useRef(continuousMode);
  const wakeStateRef = useRef(wakeState);
  const returnToStandbyRef = useRef(false);
  const isSpeakingRef = useRef(isSpeaking);
  const onTranscriptRef = useRef(onTranscriptReady);
  const onWakeRef = useRef(onWakeWord);
  const onSleepRef = useRef(onSleepCommand);

  continuousRef.current = continuousMode;
  wakeStateRef.current = wakeState;
  isSpeakingRef.current = isSpeaking;
  onTranscriptRef.current = onTranscriptReady;
  onWakeRef.current = onWakeWord;
  onSleepRef.current = onSleepCommand;

  const stopSpeaking = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
      } catch {
        // already stopped
      }
      currentSourceRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    cancelAnimationFrame(rafRef.current);
    window.clearInterval(synthTimerRef.current);
    window.clearTimeout(synthWatchdogRef.current);
    lipSyncRef.current.open = 0;
    lipSyncRef.current.width = 0;
    lipSyncRef.current.round = 0;
    lipSyncRef.current.energy = 0;
    setIsSpeaking(false);
    isSpeakingRef.current = false;
  }, [lipSyncRef]);

  const startSingleRecognitionRef = useRef<() => void>(() => {});

  const scheduleAutoRestart = useCallback((delayMs = 320) => {
    window.clearTimeout(restartTimerRef.current);
    if (!continuousRef.current || isSpeakingRef.current) return;
    restartTimerRef.current = window.setTimeout(() => {
      if (continuousRef.current && !isSpeakingRef.current) {
        startSingleRecognitionRef.current();
      }
    }, delayMs);
  }, []);

  const speakWithBrowserFallback = useCallback(
    (text: string, onDone?: () => void) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        if (continuousRef.current) {
          const nextState: WakeState = returnToStandbyRef.current ? 'standby' : 'awake';
          returnToStandbyRef.current = false;
          wakeStateRef.current = nextState;
          setWakeState(nextState);
          scheduleAutoRestart(260);
        } else {
          wakeStateRef.current = 'off';
          setWakeState('off');
        }
        onDone?.();
        return;
      }
      if (window.speechSynthesis.paused) {
        try {
          window.speechSynthesis.resume();
        } catch {
          // ignore
        }
      }
      window.speechSynthesis.cancel();
      const clean = text.replace(/[*_#`>]/g, '').trim();
      const utterance = new SpeechSynthesisUtterance(clean);
      const targetLang = detectSpeechLang(clean, language);
      const chosen = pickPreferredFemaleVoice(targetLang, activeBrowserURI);

      if (chosen) utterance.voice = chosen;
      utterance.lang = chosen?.lang || targetLang;
      utterance.rate = Math.max(0.7, Math.min(1.45, activeRate));
      const looksKnownFemale = Boolean(
        chosen && /female|tanishaa|nabanita|aditi|kavya|heera|neerja|priya|swara|samantha|karen|zira|aria|jenny|ava|emma|hi-in-x-hia|bn-in-x-bna/i.test(chosen.name)
      );
      utterance.pitch = Math.max(
        0.7,
        Math.min(1.5, looksKnownFemale ? activePitch : Math.max(1.16, activePitch))
      );

      let wordPulse = 0;
      let sawBoundary = false;
      utterance.onboundary = () => {
        // Real speech-word boundary event drives mouth opening truthfully
        sawBoundary = true;
        wordPulse = 0.85;
      };
      const startLipSync = () => {
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        wakeStateRef.current = 'speaking';
        setWakeState('speaking');
        window.clearInterval(synthTimerRef.current);
        let elapsed = 0;
        synthTimerRef.current = window.setInterval(() => {
          elapsed += 0.04;
          if (sawBoundary) {
            // Decay naturally between actual spoken words
            wordPulse = Math.max(0.06, wordPulse * 0.82);
            lipSyncRef.current.open = wordPulse;
            lipSyncRef.current.width = (wordPulse - 0.35) * 0.28;
            lipSyncRef.current.round = Math.max(0, 0.45 - wordPulse * 0.3);
            lipSyncRef.current.energy = wordPulse;
          } else {
            // Fallback syllable cadence only if browser doesn't fire onboundary
            const syll = Math.max(0.05, Math.sin(elapsed * 11) * 0.42 + 0.34);
            lipSyncRef.current.open = syll;
            lipSyncRef.current.width = 0.05;
            lipSyncRef.current.round = 0.12;
            lipSyncRef.current.energy = syll;
          }
        }, 40);
      };
      utterance.onstart = startLipSync;
      startLipSync();

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(synthWatchdogRef.current);
        window.clearInterval(synthTimerRef.current);
        lipSyncRef.current.open = 0;
        lipSyncRef.current.width = 0;
        lipSyncRef.current.round = 0;
        lipSyncRef.current.energy = 0;
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        if (continuousRef.current) {
          const nextState: WakeState = returnToStandbyRef.current ? 'standby' : 'awake';
          returnToStandbyRef.current = false;
          wakeStateRef.current = nextState;
          setWakeState(nextState);
          scheduleAutoRestart(120);
        } else {
          returnToStandbyRef.current = false;
          wakeStateRef.current = 'off';
          setWakeState('off');
        }
        onDone?.();
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      // Safety watchdog in case Android/Desktop Chrome drops onend
      window.clearTimeout(synthWatchdogRef.current);
      const maxWaitMs = Math.min(7500, Math.max(1700, clean.length * 105));
      synthWatchdogRef.current = window.setTimeout(finish, maxWaitMs);
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    },
    [activeBrowserURI, activePitch, activeRate, language, lipSyncRef, scheduleAutoRestart]
  );

  const cleanupMediaRecorder = useCallback((discard = false) => {
    discardRecordingRef.current = discard;
    cancelAnimationFrame(vadRafRef.current);
    vadRafRef.current = 0;
    if (vadCtxRef.current) {
      vadCtxRef.current.close().catch(() => {});
      vadCtxRef.current = null;
    }
    if (mediaRecorderRef.current) {
      const rec = mediaRecorderRef.current;
      if (rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
      if (discard) mediaRecorderRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, []);

  const pauseAllMicInput = useCallback(() => {
    if (recognitionRef.current) {
      const prevRec = recognitionRef.current;
      prevRec.onresult = null;
      prevRec.onerror = null;
      prevRec.onend = null;
      recognitionRef.current = null;
      try {
        prevRec.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current) {
      cleanupMediaRecorder(true);
    } else if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setIsListening(false);
    setLiveTranscript('');
  }, [cleanupMediaRecorder]);

  // Zero-latency instant reply (used for "Haan Boss!" / "হ্যাঁ বস!" and quick greetings)
  const speakInstant = useCallback(
    (text: string): Promise<void> => {
      returnToStandbyRef.current = wakeStateRef.current === 'standby';
      pauseAllMicInput();
      window.clearTimeout(restartTimerRef.current);
      stopSpeaking();
      if (!voiceEnabled || !text.trim()) {
        if (continuousRef.current) {
          const nextState: WakeState = returnToStandbyRef.current ? 'standby' : 'awake';
          returnToStandbyRef.current = false;
          wakeStateRef.current = nextState;
          setWakeState(nextState);
          scheduleAutoRestart(220);
        }
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        speakWithBrowserFallback(text, resolve);
      });
    },
    [pauseAllMicInput, scheduleAutoRestart, speakWithBrowserFallback, stopSpeaking, voiceEnabled]
  );

  const speak = useCallback(
    async (
      text: string,
      expression: AvatarExpression = 'neutral',
      options?: { preferInstant?: boolean; forceCloud?: boolean }
    ) => {
      // Browser-only instant mode skips cloud TTS
      if (
        !options?.forceCloud &&
        (voiceEngine === 'browser' || (options?.preferInstant && voiceEngine !== 'studio'))
      ) {
        await speakInstant(text);
        return;
      }

      // Remember if Tara should return to standby sleep after speaking (e.g. goodbye phrase)
      returnToStandbyRef.current = wakeStateRef.current === 'standby';

      // Pause live mic (both SpeechRecognition & APK MediaRecorder) while Tara speaks
      pauseAllMicInput();
      window.clearTimeout(restartTimerRef.current);
      stopSpeaking();
      if (!voiceEnabled || !text.trim()) {
        if (continuousRef.current) {
          const nextState: WakeState = returnToStandbyRef.current ? 'standby' : 'awake';
          returnToStandbyRef.current = false;
          wakeStateRef.current = nextState;
          setWakeState(nextState);
          scheduleAutoRestart(120);
        } else {
          returnToStandbyRef.current = false;
        }
        return;
      }

      setIsSpeaking(true);
      isSpeakingRef.current = true;
      wakeStateRef.current = 'speaking';
      setWakeState('speaking');
      try {
        const abortController = new AbortController();
        ttsAbortRef.current = abortController;
        const timeoutMs = voiceEngine === 'studio' ? 8500 : 4500;
        const timeoutId = window.setTimeout(() => abortController.abort(), timeoutMs);

        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: abortController.signal,
          body: JSON.stringify({
            text,
            language,
            voice: activeVoiceName,
            voiceStyle: activeVoiceStyle,
            expression,
          }),
        });
        window.clearTimeout(timeoutId);
        if (ttsAbortRef.current === abortController) ttsAbortRef.current = null;

        if (!res.ok) throw new Error('TTS unavailable');
        const data = (await res.json()) as { audioBase64?: string };
        if (!data.audioBase64) throw new Error('Empty audio');

        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = Math.max(0.75, Math.min(1.35, activeRate));
        if (typeof source.detune !== 'undefined') {
          // Subtle real-time pitch shift in cents matching the user's Pitch slider
          source.detune.value = Math.round((activePitch - 1.0) * 650);
        }
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.58;

        source.connect(analyser);
        analyser.connect(ctx.destination);
        currentSourceRef.current = source;

        const bins = new Uint8Array(analyser.frequencyBinCount);
        const sample = () => {
          if (!currentSourceRef.current) return;
          analyser.getByteFrequencyData(bins);
          let low = 0;
          let mid = 0;
          let high = 0;
          for (let i = 2; i < 12; i++) low += bins[i];
          for (let i = 12; i < 34; i++) mid += bins[i];
          for (let i = 34; i < 70; i++) high += bins[i];
          low /= 10 * 255;
          mid /= 22 * 255;
          high /= 36 * 255;

          const energy = Math.min(1, (low * 0.52 + mid * 0.92 + high * 0.36) * 2.0);
          lipSyncRef.current.open = Math.min(1, energy * 1.12);
          lipSyncRef.current.width = Math.min(0.6, Math.max(-0.2, (high - low) * 1.4));
          lipSyncRef.current.round = Math.min(0.8, Math.max(0, (low - mid * 0.6) * 1.6));
          lipSyncRef.current.energy = energy;
          rafRef.current = requestAnimationFrame(sample);
        };

        source.onended = () => {
          if (currentSourceRef.current === source) {
            currentSourceRef.current = null;
            cancelAnimationFrame(rafRef.current);
            lipSyncRef.current.open = 0;
            lipSyncRef.current.width = 0;
            lipSyncRef.current.round = 0;
            lipSyncRef.current.energy = 0;
            setIsSpeaking(false);
            isSpeakingRef.current = false;
            if (continuousRef.current) {
              const nextState: WakeState = returnToStandbyRef.current ? 'standby' : 'awake';
              returnToStandbyRef.current = false;
              wakeStateRef.current = nextState;
              setWakeState(nextState);
              scheduleAutoRestart(120);
            } else {
              returnToStandbyRef.current = false;
              wakeStateRef.current = 'off';
              setWakeState('off');
            }
          }
        };

        source.start();
        sample();
      } catch {
        // Immediate fallback to browser voice if cloud TTS is slow/busy
        speakWithBrowserFallback(text);
      }
    },
    [
      activePitch,
      activeRate,
      activeVoiceName,
      activeVoiceStyle,
      language,
      lipSyncRef,
      scheduleAutoRestart,
      speakInstant,
      speakWithBrowserFallback,
      stopSpeaking,
      voiceEnabled,
      voiceEngine,
    ]
  );

  const stopListening = useCallback(
    (discard = false) => {
      window.clearTimeout(restartTimerRef.current);
      window.clearTimeout(silenceTimerRef.current);
      if (recognitionRef.current) {
        const prevRec = recognitionRef.current;
        prevRec.onresult = null;
        prevRec.onerror = null;
        prevRec.onend = null;
        recognitionRef.current = null;
        try {
          prevRec.stop();
        } catch {
          // ignore
        }
      }
      if (!discard && mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelAnimationFrame(vadRafRef.current);
        vadRafRef.current = 0;
        if (vadCtxRef.current) {
          vadCtxRef.current.close().catch(() => {});
          vadCtxRef.current = null;
        }
        try {
          mediaRecorderRef.current.stop();
        } catch {
          cleanupMediaRecorder(true);
        }
      } else {
        cleanupMediaRecorder(true);
      }
      setIsListening(false);
      setLiveTranscript('');
    },
    [cleanupMediaRecorder]
  );

  const handleFinalSpokenText = useCallback(
    (spokenRaw: string) => {
      const spoken = spokenRaw.trim();
      if (!spoken) {
        if (continuousRef.current && !isSpeakingRef.current) {
          scheduleAutoRestart(280);
        }
        return;
      }

      if (continuousRef.current && wakeStateRef.current === 'standby') {
        const wake = parseWakeWord(spoken);
        if (wake.matched) {
          playWakeChime();
          setWakeState('awake');
          wakeStateRef.current = 'awake';
          if (wake.remainder) {
            onTranscriptRef.current(wake.remainder, { wokeUp: true, rawText: spoken });
          } else {
            onWakeRef.current?.(spoken);
          }
          return;
        }
        scheduleAutoRestart(220);
        return;
      }

      if (continuousRef.current && isSleepPhrase(spoken)) {
        returnToStandbyRef.current = true;
        setWakeState('standby');
        wakeStateRef.current = 'standby';
        onSleepRef.current?.();
        return;
      }

      const wakeCheck = parseWakeWord(spoken);
      if (wakeCheck.matched && !wakeCheck.remainder) {
        playWakeChime();
        onWakeRef.current?.(spoken);
        return;
      }
      onTranscriptRef.current(wakeCheck.matched ? wakeCheck.remainder : spoken, {
        wokeUp: wakeCheck.matched,
        rawText: spoken,
      });
    },
    [scheduleAutoRestart]
  );

  const startCloudRecorder = useCallback(async () => {
    if (mediaRecorderRef.current || isSpeakingRef.current || isTranscribingRef.current) return;
    setMicError('');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Microphone is not supported on this device/APK.');
      setIsListening(false);
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        setMicError('Microphone permission blocked. Allow Mic in Android App Settings.');
        setContinuousMode(false);
        setWakeState('off');
        wakeStateRef.current = 'off';
        continuousRef.current = false;
        setIsListening(false);
        return;
      }
    }

    // Abort immediately if speaking/stopped while awaiting permission prompt
    if (isSpeakingRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    micStreamRef.current = stream;
    discardRecordingRef.current = false;
    recordedChunksRef.current = [];

    const preferredMime = pickSupportedAudioMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
    } catch {
      recorder = new MediaRecorder(stream);
    }

    let sawSpeech = false;
    let stoppedBySilence = false;
    const startedAt = Date.now();
    let lastSpeechAt = startedAt;

    // Real-time Web Audio Voice Activity Detection so APK users don't have to tap Stop
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const vCtx = new AudioCtx();
      vadCtxRef.current = vCtx;
      if (vCtx.state === 'suspended') {
        void vCtx.resume();
      }
      const src = vCtx.createMediaStreamSource(stream);
      const analyser = vCtx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const pcm = new Uint8Array(analyser.fftSize);

      const monitor = () => {
        if (mediaRecorderRef.current !== recorder || recorder.state !== 'recording') return;
        analyser.getByteTimeDomainData(pcm);
        let sumSq = 0;
        for (let i = 0; i < pcm.length; i++) {
          const norm = (pcm[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / pcm.length);
        const now = Date.now();
        const elapsed = now - startedAt;

        if (rms > 0.032) {
          sawSpeech = true;
          lastSpeechAt = now;
        }

        // Auto-stop shortly after user finishes speaking (1.05s pause)
        if (sawSpeech && now - lastSpeechAt > 1050 && elapsed > 900) {
          stoppedBySilence = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          return;
        }

        // Discard pure silence cycles cleanly in continuous mode (no wasted API calls)
        if (!sawSpeech && elapsed > (continuousRef.current ? 5000 : 8000)) {
          discardRecordingRef.current = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          return;
        }

        // Safety hard cap per utterance (12 seconds)
        if (elapsed > 12000) {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          return;
        }

        vadRafRef.current = requestAnimationFrame(monitor);
      };
      vadRafRef.current = requestAnimationFrame(monitor);
    } catch {
      // If AudioContext VAD fails in a restricted WebView, fall back to manual Stop / 9s cap
      window.setTimeout(() => {
        if (mediaRecorderRef.current === recorder && recorder.state === 'recording') {
          sawSpeech = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      }, 9000);
    }

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = 0;
      if (vadCtxRef.current) {
        vadCtxRef.current.close().catch(() => {});
        vadCtxRef.current = null;
      }
      if (micStreamRef.current === stream) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      } else {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;

      const shouldDiscard = discardRecordingRef.current;
      discardRecordingRef.current = false;
      setIsListening(false);

      const blob = new Blob(recordedChunksRef.current, {
        type: recorder.mimeType || preferredMime || 'audio/webm',
      });
      recordedChunksRef.current = [];

      if (shouldDiscard || blob.size < 600 || (!sawSpeech && stoppedBySilence)) {
        setLiveTranscript('');
        if (continuousRef.current && !isSpeakingRef.current) {
          scheduleAutoRestart(320);
        }
        return;
      }

      isTranscribingRef.current = true;
      setLiveTranscript('Listening done · Processing…');
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const result = String(reader.result || '');
          const base64 = result.split(',')[1];
          if (!base64) throw new Error('Empty recording');

          const ctrl = new AbortController();
          const tId = window.setTimeout(() => ctrl.abort(), 14000);
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl.signal,
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || preferredMime || 'audio/webm',
              language,
            }),
          });
          window.clearTimeout(tId);

          if (!res.ok) throw new Error('Transcription failed');
          const data = (await res.json()) as { text?: string };
          const text = (data.text || '').trim();
          setLiveTranscript('');
          isTranscribingRef.current = false;

          if (text) {
            setMicError('');
            handleFinalSpokenText(text);
          } else if (continuousRef.current && !isSpeakingRef.current) {
            scheduleAutoRestart(360);
          }
        } catch {
          setLiveTranscript('');
          isTranscribingRef.current = false;
          if (!continuousRef.current) {
            setMicError('Could not process voice. Check internet and tap Mic.');
          } else if (!isSpeakingRef.current) {
            scheduleAutoRestart(1400);
          }
        }
      };
      reader.readAsDataURL(blob);
    };

    mediaRecorderRef.current = recorder;
    setIsListening(true);
    setLiveTranscript(continuousRef.current ? 'Listening…' : 'Speak now · Tap Stop or pause');
    try {
      recorder.start(250);
    } catch {
      cleanupMediaRecorder(true);
      setIsListening(false);
      setLiveTranscript('');
      setMicError('Voice recording could not start on this device.');
    }
  }, [cleanupMediaRecorder, handleFinalSpokenText, language, scheduleAutoRestart]);

  const startSingleRecognition = useCallback(async () => {
    if (
      recognitionRef.current ||
      mediaRecorderRef.current ||
      isSpeakingRef.current ||
      isTranscribingRef.current
    ) {
      return;
    }
    setMicError('');

    // Use reliable cloud transcription automatically in Android APK WebViews
    // or after SpeechRecognition throws a network/service-not-allowed error
    if (useCloudSttRef.current) {
      await startCloudRecorder();
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition })
        .webkitSpeechRecognition;

    if (SpeechRec) {
      const rec = new SpeechRec();
      rec.lang =
        language === 'bengali'
          ? 'bn-IN'
          : language === 'hindi'
            ? 'hi-IN'
            : language === 'hinglish'
              ? 'en-IN'
              : 'en-US';
      rec.interimResults = true;
      rec.continuous = false;

      let finalText = '';
      let latestHeard = '';
      let handled = false;

      const dispatchSpoken = (spokenRaw: string) => {
        if (handled) return;
        const spoken = spokenRaw.trim();
        if (!spoken) return;
        handled = true;
        window.clearTimeout(silenceTimerRef.current);

        if (recognitionRef.current === rec) {
          rec.onresult = null;
          rec.onerror = null;
          rec.onend = null;
          recognitionRef.current = null;
          try {
            rec.stop();
          } catch {
            // ignore
          }
        }
        setIsListening(false);
        setLiveTranscript('');
        handleFinalSpokenText(spoken);
      };

      rec.onresult = (ev) => {
        networkErrCountRef.current = 0;
        let interim = '';
        let latestFinal = '';
        for (let i = 0; i < ev.results.length; i++) {
          const item = ev.results[i];
          const txt = item[0]?.transcript || '';
          if (item.isFinal) latestFinal += txt + ' ';
          else interim += txt;
        }
        finalText = latestFinal;
        const combined = (latestFinal + interim).trim();
        latestHeard = combined;
        setLiveTranscript(combined);

        // Dispatch instantly on final result with zero wait
        if (latestFinal.trim() && !interim.trim()) {
          dispatchSpoken(latestFinal);
          return;
        }

        // Fast reaction without cutting off multi-word Hindi/Bengali commands mid-phrase
        window.clearTimeout(silenceTimerRef.current);
        if (combined) {
          const wakeOnly = parseWakeWord(combined);
          const delayMs = wakeOnly.matched && !wakeOnly.remainder ? 320 : 920;
          silenceTimerRef.current = window.setTimeout(() => {
            if (!handled && latestHeard.trim()) {
              dispatchSpoken(latestHeard);
            }
          }, delayMs);
        }
      };

      let switchedToCloud = false;
      rec.onerror = (ev) => {
        window.clearTimeout(silenceTimerRef.current);
        if (ev.error === 'not-allowed') {
          setMicError('Microphone access was blocked. Allow microphone permission in settings.');
          setContinuousMode(false);
          setWakeState('off');
          wakeStateRef.current = 'off';
          continuousRef.current = false;
        } else if (ev.error === 'network' || ev.error === 'service-not-allowed') {
          // CRITICAL APK FIX: Android WebView cannot use Chrome's private speech API and
          // immediately emits "network" or "service-not-allowed". Switch seamlessly to our
          // built-in MediaRecorder + Gemini Transcribe voice engine with ZERO error spam!
          networkErrCountRef.current += 1;
          useCloudSttRef.current = true;
          switchedToCloud = true;
          setMicError('');
          if (recognitionRef.current === rec) {
            rec.onresult = null;
            rec.onerror = null;
            rec.onend = null;
            recognitionRef.current = null;
            try {
              rec.stop();
            } catch {
              // ignore
            }
          }
          setIsListening(false);
          setLiveTranscript('');
          if (!isSpeakingRef.current) {
            void startCloudRecorder();
          }
          return;
        } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
          setMicError('Voice input interrupted. Retrying…');
        }
        setIsListening(false);
      };

      rec.onend = () => {
        window.clearTimeout(silenceTimerRef.current);
        const spoken = (finalText || latestHeard).trim();
        if (recognitionRef.current === rec) recognitionRef.current = null;
        setIsListening(false);
        setLiveTranscript('');

        if (handled || switchedToCloud) return;
        if (spoken) {
          dispatchSpoken(spoken);
          return;
        }

        if (continuousRef.current && !isSpeakingRef.current) {
          scheduleAutoRestart(180);
        }
      };

      recognitionRef.current = rec;
      setIsListening(true);
      try {
        rec.start();
        return;
      } catch {
        recognitionRef.current = null;
        setIsListening(false);
        useCloudSttRef.current = true;
        await startCloudRecorder();
        return;
      }
    }

    // Browsers without SpeechRecognition use our built-in cloud recorder directly
    await startCloudRecorder();
  }, [handleFinalSpokenText, language, scheduleAutoRestart, startCloudRecorder]);

  startSingleRecognitionRef.current = () => {
    void startSingleRecognition();
  };

  // Dedicated Start On / Off toggle for permanent hands-free "Hello Tara" mode
  const toggleContinuousMode = useCallback(
    (startInStandby = false) => {
      if (continuousRef.current) {
        continuousRef.current = false;
        setContinuousMode(false);
        setWakeState('off');
        wakeStateRef.current = 'off';
        stopSpeaking();
        stopListening(true);
      } else {
        // Pre-unlock browser speech synthesis & AudioContext inside the user click gesture
        try {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.getVoices();
            const unlock = new SpeechSynthesisUtterance('');
            unlock.volume = 0;
            window.speechSynthesis.speak(unlock);
          }
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
            audioCtxRef.current = new AudioCtx();
          }
          if (audioCtxRef.current.state === 'suspended') {
            void audioCtxRef.current.resume();
          }
        } catch {
          // ignore unlock error
        }

        continuousRef.current = true;
        setContinuousMode(true);
        const nextWake: WakeState = startInStandby ? 'standby' : 'awake';
        setWakeState(nextWake);
        wakeStateRef.current = nextWake;
        if (!startInStandby) playWakeChime();
        stopSpeaking();
        void startSingleRecognition();
      }
    },
    [startSingleRecognition, stopListening, stopSpeaking]
  );

  const wakeNow = useCallback(() => {
    if (!continuousRef.current) return;
    playWakeChime();
    returnToStandbyRef.current = false;
    wakeStateRef.current = 'awake';
    setWakeState('awake');
  }, []);

  const resumeContinuousListening = useCallback(() => {
    if (continuousRef.current && !isSpeakingRef.current) {
      scheduleAutoRestart(320);
    }
  }, [scheduleAutoRestart]);

  const putToSleep = useCallback(() => {
    if (!continuousRef.current) return;
    returnToStandbyRef.current = true;
    setWakeState('standby');
    wakeStateRef.current = 'standby';
    stopSpeaking();
    scheduleAutoRestart(280);
  }, [scheduleAutoRestart, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (isListening) stopListening(false);
    else {
      stopSpeaking();
      void startSingleRecognition();
    }
  }, [isListening, startSingleRecognition, stopListening, stopSpeaking]);

  useEffect(() => {
    return () => {
      continuousRef.current = false;
      window.clearTimeout(restartTimerRef.current);
      stopSpeaking();
      stopListening(true);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopListening, stopSpeaking]);

  return {
    isSpeaking,
    isListening,
    continuousMode,
    wakeState,
    liveTranscript,
    micError,
    speak,
    speakInstant,
    stopSpeaking,
    toggleListening,
    toggleContinuousMode,
    wakeNow,
    putToSleep,
    resumeContinuousListening,
    stopListening,
    clearMicError: () => setMicError(''),
  };
}
