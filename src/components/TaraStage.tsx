import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Battery,
  BatteryCharging,
  Clock,
  Cpu,
  ExternalLink,
  Lightbulb,
  MapPin,
  Mic,
  Moon,
  Power,
  SlidersHorizontal,
  Square,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { buildTaraAvatar, type LipSyncState, type TaraAvatarRig } from '../avatar/buildTaraAvatar';
import { ANIME_CHARACTERS, getAnimeCharacter, resolveGlowPalette } from '../data/characters';
import type { DeviceTelemetry } from '../hooks/useDeviceTelemetry';
import { AnimeTaraStage } from './AnimeTaraStage';
import { RealTaraStage } from './RealTaraStage';
import type {
  AnimeCharacterId,
  AvatarExpression,
  AvatarStyle,
  CameraPreset,
  CitationSource,
  GlowColorMode,
  LanguageMode,
  MayaScene,
  PersonalityMode,
  TaraAnimState,
  WakeState,
} from '../types';

interface TaraStageProps {
  userName?: string;
  telemetry?: DeviceTelemetry;
  avatarStyle: AvatarStyle;
  onAvatarStyleChange: (style: AvatarStyle) => void;
  characterId: AnimeCharacterId;
  onCharacterChange: (id: AnimeCharacterId) => void;
  glowLightOn: boolean;
  onToggleGlowLight: () => void;
  glowColor: GlowColorMode;
  animState: TaraAnimState;
  onAnimStateChange: (state: TaraAnimState) => void;
  expression: AvatarExpression;
  onExpressionChange: (exp: AvatarExpression) => void;
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  language: LanguageMode;
  onLanguageChange: (lang: LanguageMode) => void;
  personality: PersonalityMode;
  onPersonalityChange: (mode: PersonalityMode) => void;
  lipSyncRef: React.MutableRefObject<LipSyncState>;
  isSpeaking: boolean;
  isListening: boolean;
  isThinking?: boolean;
  liveTranscript?: string;
  micError?: string;
  onClearMicError?: () => void;
  lastReplyText?: string;
  lastReplySources?: CitationSource[];
  lastReplyIsError?: boolean;
  onReplayLast?: () => void;
  onToggleMic?: () => void;
  onStopAll?: () => void;
  continuousMode: boolean;
  wakeState: WakeState;
  onToggleContinuous: (startInStandby?: boolean) => void;
  onPutToSleep: () => void;
  onWakeNow: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  darkMode: boolean;
  mayaLightingMood: MayaScene | 'default';
  compact?: boolean;
  ambientLightBrightness: number;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  portrait: { pos: [0, 1.56, 3.25], target: [0, 1.38, 0] },
  closeup: { pos: [0, 1.80, 2.15], target: [0, 1.72, 0.06] },
  studio: { pos: [0.30, 1.48, 4.05], target: [0, 1.28, 0] },
};

const ANIM_STATE_OPTIONS: Array<{ id: TaraAnimState; label: string }> = [
  { id: 'IDLE', label: 'Idle' },
  { id: 'GREETING', label: 'Greeting' },
  { id: 'HAPPY', label: 'Happy' },
  { id: 'THINKING', label: 'Thinking' },
  { id: 'GOODBYE', label: 'Goodbye' },
];

export function TaraStage({
  userName = 'Boss',
  telemetry,
  avatarStyle,
  onAvatarStyleChange,
  characterId,
  onCharacterChange,
  glowLightOn,
  onToggleGlowLight,
  glowColor,
  animState,
  onAnimStateChange,
  expression,
  onExpressionChange: _onExpressionChange,
  cameraPreset,
  onCameraPresetChange,
  language,
  onLanguageChange,
  personality,
  onPersonalityChange,
  lipSyncRef,
  isSpeaking,
  isListening,
  isThinking = false,
  liveTranscript = '',
  micError = '',
  onClearMicError,
  lastReplyText = '',
  lastReplySources = [],
  lastReplyIsError = false,
  onReplayLast,
  onToggleMic,
  onStopAll,
  continuousMode,
  wakeState,
  onToggleContinuous,
  onPutToSleep,
  onWakeNow,
  voiceEnabled,
  onToggleVoice,
  darkMode,
  mayaLightingMood,
  compact = false,
  ambientLightBrightness,
}: TaraStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const expressionRef = useRef(expression);
  const isSpeakingRef = useRef(isSpeaking);
  const isSleepingRef = useRef(wakeState === 'standby');
  const cameraPresetRef = useRef(cameraPreset);
  const darkModeRef = useRef(darkMode);
  const moodRef = useRef(mayaLightingMood);
  const brightnessRef = useRef(ambientLightBrightness);
  const pointerRef = useRef({ x: 0, y: 0 });
  const manualCameraRef = useRef(false);

  useEffect(() => {
    expressionRef.current = expression;
  }, [expression]);
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);
  useEffect(() => {
    isSleepingRef.current = wakeState === 'standby';
  }, [wakeState]);
  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    manualCameraRef.current = false;
  }, [cameraPreset]);
  useEffect(() => {
    darkModeRef.current = darkMode;
  }, [darkMode]);
  useEffect(() => {
    moodRef.current = mayaLightingMood;
  }, [mayaLightingMood]);
  useEffect(() => {
    brightnessRef.current = ambientLightBrightness;
  }, [ambientLightBrightness]);

  // Mount Three.js 3D Avatar only when '3d' avatarStyle is active
  useEffect(() => {
    if (avatarStyle !== '3d') return;
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    setWebglError(false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => setWebglError(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#030306');
    scene.fog = new THREE.FogExp2('#030306', 0.055);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    const startPreset = CAMERA_PRESETS[cameraPresetRef.current];
    camera.position.set(...startPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...startPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 1.65;
    controls.maxDistance = 4.9;
    controls.minPolarAngle = Math.PI * 0.32;
    controls.maxPolarAngle = Math.PI * 0.58;
    controls.minAzimuthAngle = -Math.PI * 0.36;
    controls.maxAzimuthAngle = Math.PI * 0.36;
    controls.addEventListener('start', () => {
      manualCameraRef.current = true;
    });
    controls.update();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight('#FFF8F2', '#D4C2B6', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF1E0', 2.0);
    keyLight.position.set(2.8, 3.6, 3.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2.5;
      keyLight.shadow.camera.right = 2.5;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -1.0;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#DCE8F7', 0.65);
    fillLight.position.set(-3.0, 1.8, 2.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#F4BAC4', 1.25);
    rimLight.position.set(-1.4, 2.8, -2.6);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const rig: TaraAvatarRig = buildTaraAvatar(maxAniso);
    scene.add(rig.root);

    const moteCount = 44;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 4.5;
      motePositions[i * 3 + 1] = 0.4 + Math.random() * 2.6;
      motePositions[i * 3 + 2] = -1.2 + Math.random() * 2.2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#E7C89E',
      size: 0.028,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    renderer.setSize(width, height, false);
    if (!isSoftwareGl) renderer.compile(scene, camera);

    const onResize = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerRef.current.x = THREE.MathUtils.clamp(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -1,
        1
      );
      pointerRef.current.y = THREE.MathUtils.clamp(
        ((e.clientY - rect.top) / rect.height) * 2 - 1,
        -1,
        1
      );
    };
    window.addEventListener('pointermove', onPointerMove);

    const targetBg = new THREE.Color();
    const targetArch = new THREE.Color();
    const targetRim = new THREE.Color();
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      const isDark = darkModeRef.current;
      const mood = moodRef.current;
      const dimFactor = isSleepingRef.current
        ? 0.62
        : 0.58 + (brightnessRef.current / 100) * 0.42;

      if (mood === 'romantic') {
        targetBg.set(isDark ? '#1F1419' : '#F3E3E4');
        targetArch.set(isDark ? '#2E1E24' : '#E8CDD0');
        targetRim.set('#E87D93');
      } else if (mood === 'movie') {
        targetBg.set('#08070B');
        targetArch.set('#141219');
        targetRim.set('#C99A6A');
      } else if (mood === 'night') {
        targetBg.set('#06070B');
        targetArch.set('#12151E');
        targetRim.set('#96A5C4');
      } else if (mood === 'morning') {
        targetBg.set('#F7F1E8');
        targetArch.set('#EFE5D6');
        targetRim.set('#FFD7AE');
      } else if (isDark) {
        targetBg.set('#030306');
        targetArch.set('#111017');
        targetRim.set('#F45B7A');
      } else {
        targetBg.set('#F2ECE5');
        targetArch.set('#E9E0D6');
        targetRim.set('#F4BAC4');
      }

      (scene.background as THREE.Color).lerp(targetBg, 0.05);
      (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
      rig.studioArchMat.color.lerp(targetArch, 0.05);
      rimLight.color.lerp(targetRim, 0.06);
      keyLight.intensity = THREE.MathUtils.damp(
        keyLight.intensity,
        (isDark || mood === 'night' || mood === 'movie' ? 1.45 : 2.0) * dimFactor,
        3.5,
        delta
      );

      if (!manualCameraRef.current) {
        const preset = CAMERA_PRESETS[cameraPresetRef.current];
        targetPos.set(...preset.pos);
        targetLook.set(...preset.target);
        camera.position.lerp(targetPos, 1 - Math.exp(-4.2 * delta));
        controls.target.lerp(targetLook, 1 - Math.exp(-4.8 * delta));
      }
      controls.update();

      rig.update(
        delta,
        elapsed,
        expressionRef.current,
        lipSyncRef.current,
        pointerRef.current.x,
        pointerRef.current.y,
        isSpeakingRef.current,
        isSleepingRef.current
      );

      motes.rotation.y = elapsed * 0.015;
      motes.position.y = Math.sin(elapsed * 0.4) * 0.06;

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      rig.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      renderer.dispose();
    };
  }, [avatarStyle, lipSyncRef]);

  const activeChar = getAnimeCharacter(characterId);
  const glowPalette = resolveGlowPalette(glowColor, activeChar);
  const glowRgbStr = glowPalette.primary.join(',');
  const effectiveLightOn = glowLightOn;

  const statusLabel =
    wakeState === 'standby'
      ? 'Sleeping · Say "Hello TARA"'
      : isListening
        ? 'Listening…'
        : isThinking
          ? 'Thinking…'
          : isSpeaking
            ? 'Speaking…'
            : animState === 'GREETING'
              ? `Hello ${userName || 'Boss'}!`
              : animState === 'GOODBYE'
                ? 'Goodbye'
                : 'Voice Assistant';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#EFE9E2] dark:bg-[#030306]">
      {/* Full-Screen Character Canvas (Cutout Anime Girl / Real / 3D) */}
      {avatarStyle === 'anime' ? (
        <AnimeTaraStage
          characterId={characterId}
          glowColor={glowColor}
          lightOn={effectiveLightOn}
          animState={animState}
          expression={expression}
          lipSyncRef={lipSyncRef}
          isSpeaking={isSpeaking}
          isListening={isListening}
          wakeState={wakeState}
          darkMode={darkMode}
          mayaLightingMood={mayaLightingMood}
          ambientLightBrightness={ambientLightBrightness}
        />
      ) : avatarStyle === 'real' ? (
        <RealTaraStage
          expression={expression}
          lipSyncRef={lipSyncRef}
          isSpeaking={isSpeaking}
          isListening={isListening}
          wakeState={wakeState}
          darkMode={darkMode}
          mayaLightingMood={mayaLightingMood}
          ambientLightBrightness={ambientLightBrightness}
        />
      ) : (
        <>
          <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
          {webglError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F2ECE5] p-8 text-center dark:bg-[#030306]">
              <p className="font-display text-2xl text-[#1C1917] dark:text-[#F5F2EE]">TARA AI 2.0</p>
              <p className="mt-2 max-w-sm text-sm text-[#6B625B] dark:text-[#A39A96]">
                3D view is unavailable on this display. Switching to Anime 2.0 is recommended.
              </p>
            </div>
          )}
        </>
      )}

      {/* Top Gradient Vignette for crisp HUD readability */}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 via-black/20 to-transparent" />
      )}

      {/* Bottom Gradient Vignette for crisp voice dock readability */}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      )}

      {/* Top-Left App Identity HUD */}
      {!compact ? (
        <div className="pointer-events-none absolute top-4 left-4 right-16 z-10 flex flex-col gap-1.5 sm:top-5 sm:left-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="font-semibold tracking-wide"
              style={{ color: `rgb(${glowRgbStr})` }}
            >
              TARA AI 2.0
            </span>
            <span className="text-white/40" aria-hidden="true">·</span>
            <span
              className={
                telemetry?.online === false
                  ? 'font-medium text-red-400'
                  : 'font-medium text-emerald-400'
              }
            >
              {telemetry?.online === false ? 'Offline' : 'Online'}
            </span>
            <span className="hidden text-white/40 sm:inline" aria-hidden="true">·</span>
            <span className="hidden text-white/70 sm:inline">{statusLabel}</span>
          </div>

          <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight text-white drop-shadow-sm sm:text-3xl">
            Hello, {userName || 'Boss'}
          </h1>

          {/* Compact Real Telemetry Strip: Location · Time · RAM · Battery */}
          {telemetry && (
            <div className="pointer-events-auto mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-white/75">
              <button
                type="button"
                onClick={telemetry.refreshLocation}
                title="Refresh location"
                className="inline-flex items-center gap-1 transition-colors hover:text-white"
              >
                <MapPin className="h-3 w-3 text-white/60" />
                <span className="max-w-[120px] truncate">{telemetry.locationLabel}</span>
              </button>
              <span className="inline-flex items-center gap-1 font-mono-num">
                <Clock className="h-3 w-3 text-white/60" />
                <span>{telemetry.time}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num">
                <Cpu className="h-3 w-3 text-white/60" />
                <span>{telemetry.ramLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num">
                {telemetry.batteryCharging ? (
                  <BatteryCharging className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Battery className="h-3 w-3 text-white/60" />
                )}
                <span>{telemetry.batteryLabel}</span>
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="pointer-events-none absolute top-4 left-4 z-10 flex items-center gap-2 rounded-lg bg-[#0B0A0F]/85 px-3 py-1.5 text-xs text-[#E5DDD9]">
          <span className="font-display text-sm font-semibold text-white">
            {avatarStyle === 'anime' ? activeChar.name : 'TARA'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-medium">{statusLabel}</span>
        </div>
      )}

      {/* Top-Right Compact Hardware Switches: Mute + Stage Glow Light */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-center gap-2.5 sm:top-5 sm:right-6">
        <button
          type="button"
          onClick={onToggleVoice}
          title={voiceEnabled ? 'Mute TARA voice' : 'Unmute TARA voice'}
          aria-label={voiceEnabled ? 'Mute TARA voice' : 'Unmute TARA voice'}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0D0C12]/80 text-white backdrop-blur-sm transition-colors hover:border-white/35"
        >
          {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-white/60" />}
        </button>

        {avatarStyle === 'anime' && (
          <button
            type="button"
            onClick={onToggleGlowLight}
            title={effectiveLightOn ? 'Turn stage light OFF' : 'Turn stage light ON'}
            aria-label={effectiveLightOn ? 'Turn stage light OFF' : 'Turn stage light ON'}
            className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-sm transition-all duration-150 hover:scale-105 active:scale-95 ${
              effectiveLightOn
                ? 'border-white/40 bg-white/15 text-white'
                : 'border-white/15 bg-[#0D0C12]/80 text-white/65'
            }`}
            style={
              effectiveLightOn
                ? { boxShadow: `0 0 22px rgba(${glowRgbStr}, 0.7)` }
                : undefined
            }
          >
            <Lightbulb
              className="h-4 w-4"
              style={effectiveLightOn ? { color: `rgb(${glowRgbStr})` } : undefined}
            />
          </button>
        )}
      </div>

      {/* Home Voice-Only HUD (NO Chat Box, NO Text Input!) */}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center gap-3 px-4 sm:bottom-6">
          {/* Transient Spoken Caption / Status */}
          <div className="flex w-full max-w-md flex-col items-center gap-1.5 text-center">
            {micError && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-red-400/35 bg-red-950/85 px-3.5 py-1.5 text-xs text-red-100 backdrop-blur-sm">
                <span>{micError}</span>
                {onClearMicError && (
                  <button type="button" onClick={onClearMicError} className="font-semibold underline">
                    OK
                  </button>
                )}
              </div>
            )}

            {liveTranscript ? (
              <p className="rounded-2xl border border-white/15 bg-black/65 px-4 py-2 text-sm text-white backdrop-blur-md">
                “{liveTranscript}”
              </p>
            ) : lastReplyText &&
              (isSpeaking ||
                lastReplyIsError ||
                lastReplySources.length > 0 ||
                animState === 'GREETING' ||
                animState === 'HAPPY') ? (
              <div className="pointer-events-auto flex max-w-full flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={onReplayLast}
                  className={`max-w-full rounded-2xl border px-4 py-2 text-xs leading-relaxed backdrop-blur-md transition-colors sm:text-sm ${
                    lastReplyIsError
                      ? 'border-red-400/40 bg-red-950/80 text-red-100'
                      : 'border-white/12 bg-black/65 text-white/95 hover:border-white/30'
                  }`}
                >
                  {lastReplyText}
                </button>
                {lastReplySources.length > 0 && (
                  <div className="flex w-full flex-col items-center gap-2 pt-0.5">
                    <a
                      href={lastReplySources[0].url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-105 active:scale-95 sm:text-sm"
                      style={{
                        backgroundColor: `rgb(${glowRgbStr})`,
                        boxShadow: `0 0 22px rgba(${glowRgbStr}, 0.55)`,
                      }}
                    >
                      <span className="max-w-[230px] truncate">
                        {lastReplySources[0].title || 'Open in Chrome'}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>

                    {lastReplySources.length > 1 && (
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {lastReplySources.slice(1, 4).map((src, idx) => (
                          <a
                            key={`${src.url}-${idx}`}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/75 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:border-white/50"
                          >
                            <span className="max-w-[150px] truncate">{src.title || 'Open link'}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs font-medium text-white/70 sm:hidden">{statusLabel}</p>
            )}
          </div>

          {/* Collapsible Character & Animation Control Drawer */}
          {dockOpen && (
            <div className="pointer-events-auto flex w-full max-w-[600px] flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#0C0B10]/95 p-3 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Style &amp; Animations</span>
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  aria-label="Close controls"
                  className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-white/8 p-0.5">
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
                      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        avatarStyle === id
                          ? 'bg-[#BE4C63] text-white'
                          : 'text-[#C5BBB6] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {ANIM_STATE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onAnimStateChange(opt.id)}
                      className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                        animState === opt.id
                          ? 'bg-white text-[#08070B]'
                          : 'text-[#CFC6C2] hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {avatarStyle === 'anime' && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                  {ANIME_CHARACTERS.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onCharacterChange(ch.id)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        characterId === ch.id
                          ? 'bg-white/18 text-white ring-1 ring-white/30'
                          : 'text-[#B8AEA9] hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: ch.accentHex }}
                      />
                      <span>{ch.name.replace('TARA ', '')}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="flex items-center gap-1">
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
                      className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                        language === code
                          ? 'bg-white text-[#08070B]'
                          : 'text-[#C5BBB6] hover:bg-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  {(['balanced', 'sweet', 'flirty', 'caring'] as PersonalityMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onPersonalityChange(mode)}
                      className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-xs font-medium capitalize transition-colors ${
                        personality === mode
                          ? 'bg-[#BE4C63]/30 text-[#F49CAE]'
                          : 'text-[#C5BBB6] hover:bg-white/10'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                {avatarStyle === '3d' && (
                  <div className="flex items-center gap-0.5 rounded-lg bg-white/8 p-0.5">
                    {(['closeup', 'portrait', 'studio'] as CameraPreset[]).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onCameraPresetChange(preset)}
                        className={`whitespace-nowrap shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          cameraPreset === preset
                            ? 'bg-white text-[#08070B]'
                            : 'text-[#B5AAA5]'
                        }`}
                      >
                        {preset === 'closeup' ? 'Close' : preset === 'portrait' ? 'Half' : 'Full'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-white/45">
                  Quick Open
                </span>
                {[
                  { label: 'YouTube', url: 'https://www.youtube.com' },
                  { label: 'Google', url: 'https://www.google.com' },
                  { label: 'Maps', url: 'https://www.google.com/maps' },
                  { label: 'Spotify', url: 'https://open.spotify.com' },
                  { label: 'News', url: 'https://news.google.com' },
                ].map((link) => (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full border border-white/15 bg-white/6 px-2.5 py-1 text-[11px] font-medium text-white/90 transition-colors hover:border-white/40 hover:bg-white/14"
                  >
                    <span>{link.label}</span>
                    <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Flagship Symmetrical Voice Assistant Dock: Controls · Mic/Stop · Start ON/OFF */}
          <div className="pointer-events-auto flex items-center justify-center gap-5 sm:gap-7">
            {/* Left: Style & Animations Drawer Button */}
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              title="Style & Animations"
              aria-label="Open style and animation controls"
              className={`flex h-12 w-12 items-center justify-center rounded-full border backdrop-blur-md transition-all active:scale-95 ${
                dockOpen
                  ? 'border-white/40 bg-white/20 text-white'
                  : 'border-white/15 bg-[#121016]/85 text-white/85 hover:border-white/35'
              }`}
            >
              <SlidersHorizontal className="h-4.5 w-4.5" />
            </button>

            {/* Center: Primary Circular Mic / Tap to Stop Button */}
            <button
              type="button"
              onClick={
                isSpeaking || isListening || isThinking ? onStopAll : onToggleMic
              }
              aria-label={isListening || isSpeaking ? 'Tap to stop' : 'Speak to TARA'}
              className="relative flex h-[74px] w-[74px] flex-col items-center justify-center gap-0.5 rounded-full border-2 text-white shadow-xl transition-all duration-150 hover:scale-105 active:scale-95"
              style={{
                backgroundColor:
                  isListening || isSpeaking
                    ? `rgb(${glowRgbStr})`
                    : 'rgba(18, 16, 22, 0.92)',
                borderColor:
                  isListening || isSpeaking
                    ? 'rgba(255,255,255,0.85)'
                    : `rgba(${glowRgbStr}, 0.65)`,
                boxShadow:
                  isListening || isSpeaking || effectiveLightOn
                    ? `0 0 28px rgba(${glowRgbStr}, ${isListening || isSpeaking ? 0.72 : 0.35})`
                    : '0 8px 24px rgba(0,0,0,0.6)',
              }}
            >
              {isListening || isSpeaking || isThinking ? (
                <>
                  <Square className="h-5 w-5 fill-current" />
                  <span className="text-[10px] font-bold leading-none">Stop</span>
                </>
              ) : (
                <>
                  <Mic className="h-6 w-6" />
                  <span className="text-[10px] font-semibold leading-none text-white/85">
                    Speak
                  </span>
                </>
              )}
            </button>

            {/* Right: Circular ("গোল্লু") Start ON / OFF Button + Optional Sleep Toggle */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToggleContinuous(false)}
                aria-pressed={continuousMode}
                aria-label={continuousMode ? 'Turn Start mode OFF' : 'Turn Start mode ON'}
                className={`flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-full border-2 shadow-lg transition-all duration-150 active:scale-95 ${
                  continuousMode
                    ? 'border-[#FCE7EC] text-white'
                    : 'border-white/20 bg-[#121016]/90 text-white hover:border-white/40'
                }`}
                style={
                  continuousMode
                    ? {
                        backgroundColor: `rgb(${glowRgbStr})`,
                        boxShadow: `0 0 24px rgba(${glowRgbStr}, 0.65)`,
                      }
                    : undefined
                }
              >
                <Power className="h-4 w-4" />
                <span className="text-[10px] font-bold leading-none">
                  {continuousMode ? 'ON' : 'OFF'}
                </span>
              </button>

              {continuousMode && (
                <button
                  type="button"
                  onClick={wakeState === 'standby' ? onWakeNow : onPutToSleep}
                  title={wakeState === 'standby' ? 'Wake TARA' : 'Sleep mode'}
                  aria-label={wakeState === 'standby' ? 'Wake TARA' : 'Put TARA to Sleep'}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/18 bg-[#121016]/90 text-white shadow-md transition-transform hover:scale-105 active:scale-95"
                >
                  {wakeState === 'standby' ? (
                    <Sun className="h-4 w-4 text-amber-300" />
                  ) : (
                    <Moon className="h-4 w-4 text-white/80" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
