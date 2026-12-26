import { useEffect, useRef, useState } from 'react';
import type { LipSyncState } from '../avatar/buildTaraAvatar';
import { getAnimeCharacter, resolveGlowPalette } from '../data/characters';
import type {
  AnimeCharacterId,
  AvatarExpression,
  GlowColorMode,
  MayaScene,
  TaraAnimState,
  WakeState,
} from '../types';
import { loadCutoutCharacter, type ProcessedCutout } from '../utils/cutoutAvatar';

interface AnimeTaraStageProps {
  characterId: AnimeCharacterId;
  glowColor: GlowColorMode;
  lightOn: boolean;
  animState: TaraAnimState;
  expression: AvatarExpression;
  lipSyncRef: React.MutableRefObject<LipSyncState>;
  isSpeaking: boolean;
  isListening: boolean;
  wakeState: WakeState;
  darkMode: boolean;
  mayaLightingMood: MayaScene | 'default';
  ambientLightBrightness: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
}

function createMotes(count: number): DustMote[] {
  return Array.from({ length: count }, () => ({
    x: 0.18 + Math.random() * 0.64,
    y: Math.random(),
    r: 1 + Math.random() * 2.1,
    speed: 0.025 + Math.random() * 0.045,
    drift: 0.01 + Math.random() * 0.02,
    phase: Math.random() * Math.PI * 2,
  }));
}

export function AnimeTaraStage({
  characterId,
  glowColor,
  lightOn,
  animState,
  expression,
  lipSyncRef,
  isSpeaking,
  isListening,
  wakeState,
  darkMode,
  mayaLightingMood,
  ambientLightBrightness,
}: AnimeTaraStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cutoutRef = useRef<ProcessedCutout | null>(null);
  const [loading, setLoading] = useState(true);

  const propsRef = useRef({
    characterId,
    glowColor,
    lightOn,
    animState,
    expression,
    isSpeaking,
    isListening,
    wakeState,
    darkMode,
    mayaLightingMood,
    ambientLightBrightness,
  });
  const pointerRef = useRef({ x: 0, y: 0 });
  const motesRef = useRef<DustMote[]>(createMotes(32));

  useEffect(() => {
    propsRef.current = {
      characterId,
      glowColor,
      lightOn,
      animState,
      expression,
      isSpeaking,
      isListening,
      wakeState,
      darkMode,
      mayaLightingMood,
      ambientLightBrightness,
    };
  }, [
    characterId,
    glowColor,
    lightOn,
    animState,
    expression,
    isSpeaking,
    isListening,
    wakeState,
    darkMode,
    mayaLightingMood,
    ambientLightBrightness,
  ]);

  // Load & process transparent cutout for the selected anime girl
  useEffect(() => {
    let cancelled = false;
    const def = getAnimeCharacter(characterId);
    setLoading(true);
    loadCutoutCharacter(def.imageUrl, def.face.skinSample, def.lidFallback)
      .then((processed) => {
        if (cancelled) return;
        cutoutRef.current = processed;
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [characterId]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let disposed = false;
    const startTime = performance.now();
    let lastTime = startTime;
    let blinkTimer = 2.6;
    let blinkAmount = 0;
    let curOpen = 0;
    let curTilt = 0;
    let curBounce = 0;
    let curEyeClose = 0;
    let curBlush = 0;
    let curPx = 0;
    let curPy = 0;
    let curLight = propsRef.current.lightOn ? 1 : 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth || 1;
      const h = parent.clientHeight || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const drawAnimeEyeCover = (
      eye: { x: number; y: number; rx: number; ry: number },
      lidColor: string,
      closeAmt: number,
      happyArc: boolean,
      drawX: number,
      drawY: number,
      drawW: number,
      drawH: number
    ) => {
      if (closeAmt < 0.05 && !happyArc) return;
      const ex = drawX + eye.x * drawW;
      const ey = drawY + eye.y * drawH;
      const rx = eye.rx * drawW * 1.18;
      const ry = eye.ry * drawH * 1.24;

      ctx.save();
      ctx.globalAlpha = happyArc ? Math.min(1, closeAmt * 1.25) : Math.min(1, closeAmt * 1.15);
      ctx.beginPath();
      ctx.ellipse(
        ex,
        ey,
        rx * 1.06,
        ry * (happyArc ? 1.12 : closeAmt * 1.05 + 0.1),
        0,
        0,
        Math.PI * 2
      );
      const g = ctx.createRadialGradient(ex, ey, rx * 0.2, ex, ey, rx * 1.1);
      g.addColorStop(0, lidColor);
      g.addColorStop(0.78, lidColor);
      g.addColorStop(1, 'rgba(251,229,220,0)');
      ctx.fillStyle = g;
      ctx.fill();

      ctx.strokeStyle = '#1E1A22';
      ctx.lineWidth = Math.max(1.8, drawW * 0.0052);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (happyArc) {
        ctx.moveTo(ex - rx * 0.85, ey + ry * 0.25);
        ctx.quadraticCurveTo(ex, ey - ry * 0.58, ex + rx * 0.85, ey + ry * 0.25);
      } else {
        ctx.moveTo(ex - rx * 0.88, ey + ry * 0.1);
        ctx.quadraticCurveTo(
          ex,
          ey + ry * (0.42 + 0.25 * closeAmt),
          ex + rx * 0.88,
          ey + ry * 0.1
        );
      }
      ctx.stroke();
      ctx.restore();
    };

    const drawAnimeMouth = (
      cutout: ProcessedCutout,
      mouth: { x: number; y: number; rx: number; ry: number },
      jaw: { x: number; y: number; w: number; h: number },
      openAmt: number,
      roundAmt: number,
      widthAmt: number,
      drawX: number,
      drawY: number,
      drawW: number,
      drawH: number
    ) => {
      if (openAmt < 0.03) return;
      const iw = cutout.width;
      const ih = cutout.height;
      const mx = drawX + mouth.x * drawW;
      const my = drawY + mouth.y * drawH;
      const mrx = mouth.rx * drawW * (0.85 + widthAmt * 0.22 - roundAmt * 0.18);
      const mry = Math.max(2, mouth.ry * drawH * (openAmt * 1.48 + roundAmt * 0.28));

      // Gentle jaw drop synced to real audio amplitude
      const dropPx = openAmt * drawH * 0.0072;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        drawX + (jaw.x + jaw.w / 2) * drawW,
        drawY + (jaw.y + jaw.h * 0.45) * drawH + dropPx,
        jaw.w * drawW * 0.46,
        jaw.h * drawH * 0.48,
        0,
        0,
        Math.PI * 2
      );
      ctx.clip();
      ctx.drawImage(
        cutout.canvas,
        jaw.x * iw,
        jaw.y * ih,
        jaw.w * iw,
        jaw.h * ih,
        drawX + jaw.x * drawW,
        drawY + jaw.y * drawH + dropPx,
        jaw.w * drawW,
        jaw.h * drawH
      );
      ctx.restore();

      // Open anime mouth cavity
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(mx, my + mry * 0.26, mrx * 0.85, mry * 0.84, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#58222B';
      ctx.fill();
      ctx.clip();

      if (openAmt > 0.22) {
        ctx.fillStyle = '#FFF9F7';
        ctx.fillRect(mx - mrx * 0.72, my - mry * 0.65, mrx * 1.44, mry * 0.44);
      }

      ctx.fillStyle = '#D96D7C';
      ctx.beginPath();
      ctx.ellipse(mx, my + mry * 0.92, mrx * 0.68, mry * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = '#3B1E24';
      ctx.lineWidth = Math.max(1.1, drawW * 0.0024);
      ctx.beginPath();
      ctx.ellipse(mx, my + mry * 0.26, mrx * 0.85, mry * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const drawFrame = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = (now - startTime) / 1000;

      const parent = canvas.parentElement;
      const cw = parent?.clientWidth || 640;
      const ch = parent?.clientHeight || 640;

      const {
        characterId: cId,
        glowColor: gMode,
        lightOn: isLightOn,
        animState: state,
        expression: exp,
        isSpeaking: speaking,
        isListening: listening,
        wakeState: wState,
        darkMode: isDark,
        mayaLightingMood: mood,
        ambientLightBrightness: bright,
      } = propsRef.current;

      const charDef = getAnimeCharacter(cId);
      const { primary: [pr, pg, pb], secondary: [sr, sg, sb] } = resolveGlowPalette(gMode, charDef);
      const isSleeping = wState === 'standby';
      const activeEnergy = speaking ? lipSyncRef.current.energy : 0;

      // Smooth light ignite / fade transition when user toggles Start ON or Light ON
      const targetLight = isLightOn && !isSleeping ? 1 : listening || speaking ? 0.88 : 0;
      curLight += (targetLight - curLight) * Math.min(1, dt * (targetLight > curLight ? 5.2 : 3.2));

      // Pure pitch-black clean canvas background (NO boxed backdrop behind the girl!)
      if (isDark || mood === 'movie' || mood === 'night') {
        ctx.fillStyle = '#030306';
      } else if (mood === 'romantic') {
        ctx.fillStyle = '#180E14';
      } else {
        ctx.fillStyle = '#EFE9E2';
      }
      ctx.fillRect(0, 0, cw, ch);

      // Luminous studio light rig that turns ON behind & around the transparent girl!
      if (curLight > 0.01) {
        const pulse =
          1 +
          Math.sin(t * 2.1) * 0.06 +
          (listening ? 0.14 + Math.sin(t * 5.0) * 0.08 : 0) +
          (speaking ? activeEnergy * 0.34 : 0);
        const intensity = Math.min(1.35, curLight * pulse);

        // 1. Soft overhead volumetric spotlight cone shining down on her
        ctx.save();
        const beamTopW = cw * 0.14;
        const beamBotW = Math.min(cw * 0.88, ch * 0.68);
        const beamGrad = ctx.createLinearGradient(cw * 0.5, 0, cw * 0.5, ch * 0.96);
        beamGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${0.26 * intensity})`);
        beamGrad.addColorStop(0.28, `rgba(${pr}, ${pg}, ${pb}, ${0.18 * intensity})`);
        beamGrad.addColorStop(0.82, `rgba(${pr}, ${pg}, ${pb}, ${0.07 * intensity})`);
        beamGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(cw * 0.5 - beamTopW * 0.5, 0);
        ctx.lineTo(cw * 0.5 + beamTopW * 0.5, 0);
        ctx.lineTo(cw * 0.5 + beamBotW * 0.5, ch);
        ctx.lineTo(cw * 0.5 - beamBotW * 0.5, ch);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 2. Radiant overhead lamp source glow at top center
        const lampR = Math.min(cw, ch) * 0.22;
        const lampGrad = ctx.createRadialGradient(cw * 0.5, 0, 2, cw * 0.5, 0, lampR);
        lampGrad.addColorStop(0, `rgba(255, 255, 255, ${0.52 * curLight})`);
        lampGrad.addColorStop(0.25, `rgba(${sr}, ${sg}, ${sb}, ${0.28 * intensity})`);
        lampGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
        ctx.fillStyle = lampGrad;
        ctx.beginPath();
        ctx.arc(cw * 0.5, 0, lampR, 0, Math.PI * 2);
        ctx.fill();

        // 3. Large glowing halo backlight directly behind her body & face
        const haloR = Math.min(cw, ch) * (0.44 + activeEnergy * 0.08);
        const haloY = ch * 0.42;
        const haloGrad = ctx.createRadialGradient(cw * 0.5, haloY, haloR * 0.06, cw * 0.5, haloY, haloR);
        haloGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${0.34 * intensity})`);
        haloGrad.addColorStop(0.45, `rgba(${pr}, ${pg}, ${pb}, ${0.22 * intensity})`);
        haloGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(cw * 0.5, haloY, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      const cutout = cutoutRef.current;
      if (cutout) {
        const iw = cutout.width;
        const ih = cutout.height;
        const fitScale = Math.min(cw / iw, ch / ih) * 0.99;
        const drawW = iw * fitScale;
        const drawH = ih * fitScale;

        curPx += ((isSleeping ? 0 : pointerRef.current.x) - curPx) * Math.min(1, dt * 4.5);
        curPy += ((isSleeping ? 0 : pointerRef.current.y) - curPy) * Math.min(1, dt * 4.5);

        const breath = Math.sin(t * (isSleeping ? 1.1 : 1.75));
        let targetTilt = curPx * 0.009;
        let targetBounce = -breath * 1.8;
        let targetBlush = exp === 'flirty' ? 0.55 : 0.1;

        if (isSleeping) {
          targetTilt = -0.02 + Math.sin(t * 0.7) * 0.004;
          targetBounce = breath * 1.2;
          targetBlush = 0;
        } else if (state === 'GREETING') {
          targetTilt = -0.025 + Math.sin(t * 3.4) * 0.015;
          targetBounce = -Math.abs(Math.sin(t * 4.6)) * 6.0;
          targetBlush = 0.68;
        } else if (state === 'GOODBYE') {
          targetTilt = 0.024 + Math.sin(t * 2.2) * 0.01;
          targetBounce = -Math.sin(t * 2.3) * 2.4;
          targetBlush = 0.45;
        } else if (state === 'HAPPY') {
          targetTilt = Math.sin(t * 3.0) * 0.02;
          targetBounce = -Math.abs(Math.sin(t * 5.2)) * 6.5;
          targetBlush = 0.78;
        } else if (state === 'THINKING') {
          targetTilt = 0.036 + Math.sin(t * 1.1) * 0.006;
          targetBounce = -breath * 1.0;
          targetBlush = 0.15;
        } else if (state === 'LISTENING') {
          targetTilt = -0.016 + Math.sin(t * 1.8) * 0.008;
          targetBounce = -2.4 - breath * 1.5;
          targetBlush = 0.25;
        } else if (state === 'SPEAKING' || speaking) {
          targetTilt = Math.sin(t * 2.6) * 0.018;
          targetBounce = -breath * 1.8 - activeEnergy * 3.8;
          targetBlush = 0.35;
        }

        curTilt += (targetTilt - curTilt) * Math.min(1, dt * 6);
        curBounce += (targetBounce - curBounce) * Math.min(1, dt * 8);
        curBlush += (targetBlush - curBlush) * Math.min(1, dt * 4);

        const baseDrawX = (cw - drawW) / 2 - curPx * 6;
        const baseDrawY = (ch - drawH) * 0.64 - curPy * 3 + curBounce;
        const floorY = baseDrawY + drawH * charDef.face.footY;

        // Glowing neon ring pool right under the girl's shoes when light is ON!
        if (curLight > 0.01) {
          const ringRx = drawW * (0.31 + activeEnergy * 0.03);
          const ringRy = drawH * 0.038;
          const poolGrad = ctx.createRadialGradient(
            cw * 0.5,
            floorY,
            ringRx * 0.08,
            cw * 0.5,
            floorY,
            ringRx * 1.55
          );
          poolGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${0.38 * curLight})`);
          poolGrad.addColorStop(0.52, `rgba(${pr}, ${pg}, ${pb}, ${0.26 * curLight})`);
          poolGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
          ctx.save();
          ctx.fillStyle = poolGrad;
          ctx.beginPath();
          ctx.ellipse(cw * 0.5, floorY, ringRx * 1.55, ringRy * 1.9, 0, 0, Math.PI * 2);
          ctx.fill();

          // Crisp luminous ring outline
          ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${0.78 * curLight})`;
          ctx.lineWidth = 2.0 + activeEnergy * 1.5;
          ctx.shadowColor = `rgba(${pr}, ${pg}, ${pb}, 0.95)`;
          ctx.shadowBlur = 18 * curLight;
          ctx.beginPath();
          ctx.ellipse(cw * 0.5, floorY, ringRx, ringRy, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Secondary outer delicate ring
          ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${0.42 * curLight})`;
          ctx.lineWidth = 1.2;
          ctx.shadowBlur = 10 * curLight;
          ctx.beginPath();
          ctx.ellipse(cw * 0.5, floorY, ringRx * 1.24, ringRy * 1.24, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          // Minimal dark contact shadow when light is OFF
          ctx.save();
          ctx.fillStyle = isDark ? 'rgba(0,0,0,0.6)' : 'rgba(40,32,30,0.16)';
          ctx.beginPath();
          ctx.ellipse(cw * 0.5, floorY, drawW * 0.2, drawH * 0.018, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Real audio-driven mouth lip-sync
        const targetOpen = isSleeping
          ? 0
          : speaking
            ? Math.max(0.02, lipSyncRef.current.open)
            : exp === 'surprised'
              ? 0.55
              : state === 'GREETING'
                ? 0.22
                : 0;
        curOpen += (targetOpen - curOpen) * Math.min(1, dt * 24);

        // Natural blinking + happy curved eyes + sleeping closed eyes
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkAmount = 1;
          blinkTimer = 2.6 + Math.random() * 2.8;
        }
        if (blinkAmount > 0) blinkAmount = Math.max(0, blinkAmount - dt * 6.0);
        const blinkCurve = Math.sin(blinkAmount * Math.PI);
        const happyArc = !isSleeping && state === 'HAPPY';
        const targetEyeClose = isSleeping
          ? 0.96
          : happyArc
            ? 0.92
            : state === 'GREETING' || state === 'LISTENING'
              ? blinkCurve * 0.35
              : blinkCurve;
        curEyeClose += (targetEyeClose - curEyeClose) * Math.min(1, dt * (isSleeping ? 4 : 20));

        ctx.save();
        const footAnchorX = cw / 2;
        const footAnchorY = floorY;
        ctx.translate(footAnchorX, footAnchorY);
        ctx.rotate(curTilt);
        const breatheScale =
          1 +
          breath * 0.0045 +
          (state === 'LISTENING' ? 0.015 : 0) +
          (speaking ? activeEnergy * 0.006 : 0);
        ctx.scale(breatheScale, breatheScale);
        ctx.translate(-footAnchorX, -footAnchorY);

        // Draw transparent girl silhouette with luminous rim glow when Light is ON!
        ctx.save();
        if (curLight > 0.05) {
          ctx.shadowColor = `rgba(${pr}, ${pg}, ${pb}, ${0.72 * curLight})`;
          ctx.shadowBlur = 26 * curLight + activeEnergy * 18;
        } else if (isDark) {
          // Very subtle edge lift on pure black so black hair & dress stay visible when OFF
          ctx.shadowColor = 'rgba(255, 255, 255, 0.16)';
          ctx.shadowBlur = 12;
        }
        ctx.globalAlpha = isSleeping ? 0.72 : isDark ? 0.8 + 0.2 * curLight : 1;
        ctx.drawImage(cutout.canvas, baseDrawX, baseDrawY, drawW, drawH);
        ctx.restore();

        // Subtle rosy anime cheek blush
        if (curBlush > 0.08) {
          for (const cheek of [charDef.face.leftCheek, charDef.face.rightCheek]) {
            const cx = baseDrawX + cheek.x * drawW;
            const cy = baseDrawY + cheek.y * drawH;
            const cr = drawW * 0.028;
            const bg = ctx.createRadialGradient(cx, cy, cr * 0.1, cx, cy, cr);
            bg.addColorStop(0, `rgba(242, 118, 142, ${0.42 * curBlush})`);
            bg.addColorStop(1, 'rgba(242, 118, 142, 0)');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(cx, cy, cr, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Audio-synchronized mouth lip-sync
        drawAnimeMouth(
          cutout,
          charDef.face.mouth,
          charDef.face.jawRegion,
          curOpen,
          lipSyncRef.current.round,
          lipSyncRef.current.width,
          baseDrawX,
          baseDrawY,
          drawW,
          drawH
        );

        // Eye blink / happy arc / flirt wink / sleep
        const flirtyWink =
          !isSleeping && exp === 'flirty' && state !== 'HAPPY' && t % 4.2 > 1.2 && t % 4.2 < 1.6;
        drawAnimeEyeCover(
          charDef.face.leftEye,
          cutout.lidColor,
          curEyeClose,
          happyArc,
          baseDrawX,
          baseDrawY,
          drawW,
          drawH
        );
        drawAnimeEyeCover(
          charDef.face.rightEye,
          cutout.lidColor,
          flirtyWink ? 0.96 : curEyeClose,
          happyArc,
          baseDrawX,
          baseDrawY,
          drawW,
          drawH
        );

        // Subtle thinking animation beside head
        if (state === 'THINKING' && !isSleeping) {
          const tx = baseDrawX + drawW * charDef.face.thinkingAnchor[0];
          const ty = baseDrawY + drawH * charDef.face.thinkingAnchor[1];
          for (let i = 0; i < 3; i++) {
            const p = 0.45 + Math.max(0, Math.sin(t * 4.5 - i * 0.9)) * 0.55;
            ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${p})`;
            ctx.beginPath();
            ctx.arc(
              tx + i * (drawW * 0.018),
              ty - Math.sin(t * 3 + i) * 2.5,
              drawW * (0.0055 + i * 0.0018),
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }

        ctx.restore();
      }

      // Gentle drifting luminous dust particles inside the light beam when ON
      if (curLight > 0.1) {
        ctx.save();
        for (const m of motesRef.current) {
          m.y -= m.speed * dt;
          if (m.y < -0.02) {
            m.y = 1.02;
            m.x = 0.18 + Math.random() * 0.64;
          }
          const mx = (m.x + Math.sin(t * 0.8 + m.phase) * m.drift) * cw;
          const my = m.y * ch;
          const alpha = Math.sin(m.y * Math.PI) * 0.62 * curLight;
          ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${Math.max(0, alpha)})`;
          ctx.beginPath();
          ctx.arc(mx, my, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Subtle Maya Home dimming if user lowered living room lights
      const dimOpacity = isSleeping ? 0.34 : Math.max(0, (100 - bright) * 0.0022 * (1 - curLight * 0.6));
      if (dimOpacity > 0.01) {
        ctx.fillStyle = `rgba(0, 0, 0, ${dimOpacity})`;
        ctx.fillRect(0, 0, cw, ch);
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [lipSyncRef]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#EFE9E2] dark:bg-[#030306]">
      <canvas ref={canvasRef} className="block h-full w-full" />
      {loading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[#F45B7A]" />
        </div>
      )}
    </div>
  );
}
