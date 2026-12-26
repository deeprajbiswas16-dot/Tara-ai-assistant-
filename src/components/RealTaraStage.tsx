import { useEffect, useRef, useState } from 'react';
import type { LipSyncState } from '../avatar/buildTaraAvatar';
import type { AvatarExpression, MayaScene, WakeState } from '../types';

const TARA_FULLBODY_URL = '/src/assets/images/tara_fullbody_avatar_1798198937610.jpg';

interface RealTaraStageProps {
  expression: AvatarExpression;
  lipSyncRef: React.MutableRefObject<LipSyncState>;
  isSpeaking: boolean;
  isListening: boolean;
  wakeState: WakeState;
  darkMode: boolean;
  mayaLightingMood: MayaScene | 'default';
  ambientLightBrightness: number;
}

// Verified normalized coordinates on tara_fullbody_avatar_1798198937610.jpg
const BODY_MAP = {
  leftEye: { x: 0.481, y: 0.181, rx: 0.0155, ry: 0.006 },
  rightEye: { x: 0.520, y: 0.180, rx: 0.0155, ry: 0.006 },
  mouth: { x: 0.503, y: 0.214, rx: 0.024, ry: 0.0085 },
  jawRegion: { x: 0.468, y: 0.215, w: 0.072, h: 0.032 },
  leftHand: { x: 0.335, y: 0.485, w: 0.072, h: 0.135, pivotX: 0.372, pivotY: 0.492 },
  rightHand: { x: 0.592, y: 0.485, w: 0.072, h: 0.135, pivotX: 0.625, pivotY: 0.492 },
};

export function RealTaraStage({
  expression,
  lipSyncRef,
  isSpeaking,
  isListening,
  wakeState,
  darkMode,
  mayaLightingMood,
  ambientLightBrightness,
}: RealTaraStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imgLoaded, setImgLoaded] = useState(false);

  const propsRef = useRef({
    expression,
    isSpeaking,
    isListening,
    wakeState,
    darkMode,
    mayaLightingMood,
    ambientLightBrightness,
  });
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    propsRef.current = {
      expression,
      isSpeaking,
      isListening,
      wakeState,
      darkMode,
      mayaLightingMood,
      ambientLightBrightness,
    };
  }, [expression, isSpeaking, isListening, wakeState, darkMode, mayaLightingMood, ambientLightBrightness]);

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

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = TARA_FULLBODY_URL;

    // Sample skin tones & exact studio backdrop edge colors for seamless full-width studio fill
    let leftLidColor = '#C99573';
    let rightLidColor = '#BE8A68';
    let chinShadowColor = 'rgba(66, 22, 24, 0.85)';
    let edgeTopLeft = '#E5DDD1';
    let edgeTopRight = '#EFE8DC';
    let edgeBottom = '#EDE6DB';

    const sampleColors = () => {
      try {
        const off = document.createElement('canvas');
        off.width = img.naturalWidth;
        off.height = img.naturalHeight;
        const octx = off.getContext('2d');
        if (!octx) return;
        octx.drawImage(img, 0, 0);

        const sample = (nx: number, ny: number) =>
          octx.getImageData(
            Math.max(0, Math.min(img.naturalWidth - 1, Math.floor(img.naturalWidth * nx))),
            Math.max(0, Math.min(img.naturalHeight - 1, Math.floor(img.naturalHeight * ny))),
            1,
            1
          ).data;

        const lp = sample(BODY_MAP.leftEye.x, BODY_MAP.leftEye.y - 0.011);
        const rp = sample(BODY_MAP.rightEye.x, BODY_MAP.rightEye.y - 0.011);
        leftLidColor = `rgb(${lp[0]}, ${lp[1]}, ${lp[2]})`;
        rightLidColor = `rgb(${rp[0]}, ${rp[1]}, ${rp[2]})`;

        const tl = sample(0.02, 0.08);
        const tr = sample(0.98, 0.08);
        const bm = sample(0.04, 0.94);
        edgeTopLeft = `rgb(${tl[0]}, ${tl[1]}, ${tl[2]})`;
        edgeTopRight = `rgb(${tr[0]}, ${tr[1]}, ${tr[2]})`;
        edgeBottom = `rgb(${bm[0]}, ${bm[1]}, ${bm[2]})`;
      } catch {
        // Fallback warm studio tones already set
      }
    };

    let rafId = 0;
    let disposed = false;
    const startTime = performance.now();
    let lastTime = startTime;
    let blinkTimer = 2.6;
    let blinkAmount = 0;
    let curOpen = 0;
    let curTilt = 0;
    let curHandLift = 0;
    let curHandSwing = 0;
    let curEyeClose = 0;
    let curPx = 0;
    let curPy = 0;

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

    const drawEyelid = (
      eye: typeof BODY_MAP.leftEye,
      color: string,
      closeAmt: number,
      drawX: number,
      drawY: number,
      drawW: number,
      drawH: number
    ) => {
      if (closeAmt < 0.04) return;
      const ex = drawX + eye.x * drawW;
      const ey = drawY + eye.y * drawH;
      const rx = eye.rx * drawW * 1.1;
      const ry = eye.ry * drawH * 1.25;

      ctx.save();
      ctx.globalAlpha = Math.min(1, closeAmt * 1.15);
      ctx.beginPath();
      ctx.ellipse(ex, ey - ry * (1 - closeAmt) * 0.4, rx, ry * closeAmt + 1.4, -0.04, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(ex, ey, rx * 0.1, ex, ey, rx * 1.1);
      grad.addColorStop(0, color);
      grad.addColorStop(0.75, color);
      grad.addColorStop(1, 'rgba(180,125,95,0)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = `rgba(34, 20, 18, ${0.72 * closeAmt})`;
      ctx.lineWidth = Math.max(1.2, drawW * 0.003);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - rx * 0.85, ey + ry * 0.12 * closeAmt);
      ctx.quadraticCurveTo(
        ex,
        ey + ry * (0.42 + 0.35 * closeAmt),
        ex + rx * 0.86,
        ey + ry * 0.06 * closeAmt
      );
      ctx.stroke();
      ctx.restore();
    };

    const drawAnimatedHand = (
      hand: typeof BODY_MAP.leftHand,
      lift: number,
      swingAngle: number,
      baseDrawX: number,
      baseDrawY: number,
      drawW: number,
      drawH: number,
      iw: number,
      ih: number
    ) => {
      if (Math.abs(lift) < 0.35 && Math.abs(swingAngle) < 0.002) return;
      const sx = hand.x * iw;
      const sy = hand.y * ih;
      const sw = hand.w * iw;
      const sh = hand.h * ih;

      const dx = baseDrawX + hand.x * drawW;
      const dy = baseDrawY + hand.y * drawH;
      const dw = hand.w * drawW;
      const dh = hand.h * drawH;

      const px = baseDrawX + hand.pivotX * drawW;
      const py = baseDrawY + hand.pivotY * drawH;

      ctx.save();
      // Gently clear original resting hand area with studio wall sample so zero ghost double-hand shows
      ctx.fillStyle = edgeBottom;
      ctx.beginPath();
      ctx.ellipse(dx + dw * 0.5, dy + dh * 0.58, dw * 0.42, dh * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotate & lift the real hand around her wrist/forearm pivot
      ctx.translate(px, py - lift * 0.65);
      ctx.rotate(swingAngle);
      ctx.translate(-px, -py);

      ctx.beginPath();
      ctx.ellipse(dx + dw * 0.5, dy + dh * 0.54, dw * 0.48, dh * 0.52, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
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
        expression: exp,
        isSpeaking: speaking,
        isListening: listening,
        wakeState: wState,
        darkMode: isDark,
        mayaLightingMood: mood,
        ambientLightBrightness: bright,
      } = propsRef.current;

      const isSleeping = wState === 'standby';

      // Seamless studio cyclorama wall gradient matching the real photo edges
      const hGrad = ctx.createLinearGradient(0, 0, cw, 0);
      hGrad.addColorStop(0, edgeTopLeft);
      hGrad.addColorStop(0.5, '#EFE9DF');
      hGrad.addColorStop(1, edgeTopRight);
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, cw, ch);

      const vGrad = ctx.createLinearGradient(0, ch * 0.72, 0, ch);
      vGrad.addColorStop(0, 'rgba(237, 230, 219, 0)');
      vGrad.addColorStop(1, edgeBottom);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, ch * 0.72, cw, ch * 0.28);

      if (img.complete && img.naturalWidth > 0) {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;

        // Full-body head-to-toe CONTAIN framing so her entire standing figure & sandals stay visible
        const fitScale = Math.min(cw / iw, ch / ih) * 1.03;
        const drawW = iw * fitScale;
        const drawH = ih * fitScale;

        // Subtle interactive parallax + breathing + speaking head nod
        const pTargetX = isSleeping ? 0 : pointerRef.current.x;
        const pTargetY = isSleeping ? 0 : pointerRef.current.y;
        curPx += (pTargetX - curPx) * Math.min(1, dt * 4);
        curPy += (pTargetY - curPy) * Math.min(1, dt * 4);

        const breath = Math.sin(t * (isSleeping ? 1.1 : 1.65));
        const speakNod = speaking ? Math.sin(t * 5.0) * 1.8 + lipSyncRef.current.open * 2.2 : 0;
        const listenLean = listening && !speaking ? Math.sin(t * 2.3) * 1.1 : 0;

        const targetTilt = isSleeping
          ? -0.016 + Math.sin(t * 0.7) * 0.003
          : exp === 'flirty'
            ? -0.018 + Math.sin(t * 1.3) * 0.005
            : exp === 'caring'
              ? 0.015 + Math.sin(t * 1.1) * 0.004
              : speaking
                ? Math.sin(t * 2.4) * 0.01
                : curPx * 0.008;
        curTilt += (targetTilt - curTilt) * Math.min(1, dt * 5);

        const baseDrawX = (cw - drawW) / 2 - curPx * 6;
        // Anchor feet naturally near studio floor while showing comfortable headroom above hair
        const baseDrawY = (ch - drawH) * 0.56 - curPy * 3 - breath * 1.6 + speakNod + listenLean;

        // Smooth lip-sync open value driven by Web Audio / SpeechSynthesis
        const targetOpen = isSleeping
          ? 0
          : speaking
            ? Math.max(0.06, lipSyncRef.current.open)
            : exp === 'surprised'
              ? 0.52
              : 0;
        curOpen += (targetOpen - curOpen) * Math.min(1, dt * 20);

        // Automatic soft blink or sleep closed eyes
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkAmount = 1;
          blinkTimer = 2.6 + Math.random() * 2.8;
        }
        if (blinkAmount > 0) {
          blinkAmount = Math.max(0, blinkAmount - dt * 5.8);
        }
        const blinkCurve = Math.sin(blinkAmount * Math.PI);
        const targetClose = isSleeping ? 0.94 : blinkCurve;
        curEyeClose += (targetClose - curEyeClose) * Math.min(1, dt * (isSleeping ? 4 : 22));

        // Expressive talking hand gestures for both full-body hands
        const targetHandLift = speaking
          ? 5 + lipSyncRef.current.energy * 10 + Math.sin(t * 4.5) * 3.5
          : exp === 'happy' || exp === 'flirty'
            ? 2 + Math.sin(t * 1.8) * 2
            : breath * 0.9;
        const targetHandSwing = speaking
          ? Math.sin(t * 3.4) * 0.14 + Math.cos(t * 5.2) * 0.05
          : Math.sin(t * 1.2) * 0.025;
        curHandLift += (targetHandLift - curHandLift) * Math.min(1, dt * 8);
        curHandSwing += (targetHandSwing - curHandSwing) * Math.min(1, dt * 7);

        ctx.save();
        // Pivot gentle full-body sway & breathing around her planted feet on the studio floor!
        const footAnchorX = cw / 2;
        const footAnchorY = baseDrawY + drawH * 0.94;
        ctx.translate(footAnchorX, footAnchorY);
        ctx.rotate(curTilt);
        const breatheScale = 1 + breath * 0.004 + (speaking ? lipSyncRef.current.energy * 0.005 : 0);
        ctx.scale(breatheScale, breatheScale);
        ctx.translate(-footAnchorX, -footAnchorY);

        // 1. Draw full-body real Tara photograph
        ctx.drawImage(img, baseDrawX, baseDrawY, drawW, drawH);

        // Soft feathered edge blend on left/right sides so photo blends seamlessly into wide studio walls
        if (baseDrawX > 1) {
          const edgeFade = Math.max(24, drawW * 0.08);
          const lFade = ctx.createLinearGradient(baseDrawX, 0, baseDrawX + edgeFade, 0);
          lFade.addColorStop(0, edgeTopLeft);
          lFade.addColorStop(1, 'rgba(229, 221, 209, 0)');
          ctx.fillStyle = lFade;
          ctx.fillRect(baseDrawX - 1, baseDrawY, edgeFade + 1, drawH);

          const rFade = ctx.createLinearGradient(baseDrawX + drawW - edgeFade, 0, baseDrawX + drawW, 0);
          rFade.addColorStop(0, 'rgba(239, 232, 220, 0)');
          rFade.addColorStop(1, edgeTopRight);
          ctx.fillStyle = rFade;
          ctx.fillRect(baseDrawX + drawW - edgeFade, baseDrawY, edgeFade + 1, drawH);
        }

        // 2. Real-time talking hand gestures (both left & right hands swing subtly outward while speaking!)
        drawAnimatedHand(BODY_MAP.leftHand, curHandLift, -curHandSwing, baseDrawX, baseDrawY, drawW, drawH, iw, ih);
        drawAnimatedHand(BODY_MAP.rightHand, curHandLift, curHandSwing, baseDrawX, baseDrawY, drawW, drawH, iw, ih);

        // 3. Real-time Lip-Sync Mouth & Jaw Articulation
        if (curOpen > 0.03) {
          const mx = baseDrawX + BODY_MAP.mouth.x * drawW;
          const my = baseDrawY + BODY_MAP.mouth.y * drawH;
          const mrx = BODY_MAP.mouth.rx * drawW * (0.94 + lipSyncRef.current.width * 0.14);
          const mry = Math.max(1.5, BODY_MAP.mouth.ry * drawH * curOpen * 1.25);

          ctx.save();
          const cavityGrad = ctx.createRadialGradient(
            mx,
            my + mry * 0.2,
            mry * 0.1,
            mx,
            my + mry * 0.25,
            mrx * 0.96
          );
          cavityGrad.addColorStop(0, chinShadowColor);
          cavityGrad.addColorStop(0.65, 'rgba(92, 34, 34, 0.72)');
          cavityGrad.addColorStop(1, 'rgba(120, 56, 52, 0)');
          ctx.fillStyle = cavityGrad;
          ctx.beginPath();
          ctx.ellipse(mx, my + mry * 0.35, mrx * 0.88, mry * 0.85, -0.02, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const dropPx = curOpen * drawH * 0.0085;
          const sx = BODY_MAP.jawRegion.x * iw;
          const sy = BODY_MAP.jawRegion.y * ih;
          const sw = BODY_MAP.jawRegion.w * iw;
          const sh = BODY_MAP.jawRegion.h * ih;

          const dx = baseDrawX + BODY_MAP.jawRegion.x * drawW;
          const dy = baseDrawY + BODY_MAP.jawRegion.y * drawH + dropPx;
          const dw = BODY_MAP.jawRegion.w * drawW;
          const dh = BODY_MAP.jawRegion.h * drawH;

          ctx.save();
          ctx.beginPath();
          ctx.ellipse(
            dx + dw / 2,
            dy + dh * 0.42,
            dw * 0.46,
            dh * 0.56,
            0,
            0,
            Math.PI * 2
          );
          ctx.clip();
          ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
          ctx.restore();
        }

        // 4. Natural blinking, wink, & sleeping eyelids matched to exact skin tone
        const rightClose =
          exp === 'flirty' && !isSleeping && t % 4.0 > 1.3 && t % 4.0 < 1.68
            ? 0.96
            : curEyeClose;
        drawEyelid(BODY_MAP.leftEye, leftLidColor, curEyeClose, baseDrawX, baseDrawY, drawW, drawH);
        drawEyelid(BODY_MAP.rightEye, rightLidColor, rightClose, baseDrawX, baseDrawY, drawW, drawH);

        ctx.restore();

        // 5. Ambient Maya Home & Dark Mode lighting wash over studio
        const dimOpacity = isSleeping ? 0.34 : (100 - bright) * 0.0032;
        if (mood === 'romantic') {
          ctx.fillStyle = `rgba(190, 76, 99, ${isDark ? 0.22 : 0.12})`;
          ctx.fillRect(0, 0, cw, ch);
        } else if (mood === 'movie') {
          ctx.fillStyle = 'rgba(18, 14, 28, 0.36)';
          ctx.fillRect(0, 0, cw, ch);
        } else if (mood === 'night') {
          ctx.fillStyle = 'rgba(12, 16, 28, 0.42)';
          ctx.fillRect(0, 0, cw, ch);
        } else if (mood === 'morning') {
          ctx.fillStyle = 'rgba(255, 226, 178, 0.10)';
          ctx.fillRect(0, 0, cw, ch);
        } else if (isDark) {
          ctx.fillStyle = 'rgba(20, 16, 20, 0.26)';
          ctx.fillRect(0, 0, cw, ch);
        }

        if (dimOpacity > 0.01) {
          ctx.fillStyle = `rgba(18, 14, 18, ${dimOpacity})`;
          ctx.fillRect(0, 0, cw, ch);
        }

        // Subtle warm bottom vignette for legibility of bottom controls
        const vig = ctx.createLinearGradient(0, ch * 0.72, 0, ch);
        vig.addColorStop(0, 'rgba(20, 15, 14, 0)');
        vig.addColorStop(1, 'rgba(20, 15, 14, 0.28)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, ch * 0.72, cw, ch * 0.28);

        // Soft glowing rim border when listening or speaking
        if (speaking || listening) {
          const ringAlpha = speaking
            ? 0.26 + lipSyncRef.current.energy * 0.45
            : 0.22 + Math.sin(t * 4) * 0.08;
          ctx.strokeStyle = `rgba(190, 76, 99, ${ringAlpha})`;
          ctx.lineWidth = speaking ? 6 : 4;
          ctx.strokeRect(2, 2, cw - 4, ch - 4);
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    img.onload = () => {
      sampleColors();
      setImgLoaded(true);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [lipSyncRef]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#ECE4DA] dark:bg-[#181518]">
      {!imgLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#ECE4DA]">
          <img
            src={TARA_FULLBODY_URL}
            alt="Tara AI Full Body"
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain object-center opacity-95"
          />
        </div>
      )}
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
