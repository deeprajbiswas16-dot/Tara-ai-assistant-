import { useEffect, useState } from 'react';

export interface ProcessedCutout {
  canvas: HTMLCanvasElement;
  lidColor: string;
  width: number;
  height: number;
}

const cutoutCache = new Map<string, ProcessedCutout>();
const dataUrlCache = new Map<string, string>();
const inflight = new Map<string, Promise<ProcessedCutout>>();

/**
 * Removes the solid chroma-key green screen (#00FF00) background from a character
 * portrait using flood-free soft alpha matting + green despill, returning a pure
 * transparent RGBA canvas with zero green halo or box background.
 */
function keyOutGreenScreen(
  img: HTMLImageElement,
  skinSample: [number, number],
  lidFallback: string,
  maxDim?: number
): ProcessedCutout {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  const scale = maxDim ? Math.min(1, maxDim / Math.max(natW, natH)) : 1;
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas, lidColor: lidFallback, width: w, height: h };
  }

  ctx.drawImage(img, 0, 0, w, h);

  // Sample skin tone for natural blinking eyelid color before alpha manipulation
  let lidColor = lidFallback;
  try {
    const sx = Math.max(0, Math.min(w - 1, Math.floor(w * skinSample[0])));
    const sy = Math.max(0, Math.min(h - 1, Math.floor(h * skinSample[1])));
    const sp = ctx.getImageData(sx, sy, 1, 1).data;
    if (sp[3] > 200) {
      lidColor = `rgb(${sp[0]}, ${sp[1]}, ${sp[2]})`;
    }
  } catch {
    // keep fallback
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Step 1: Remove chroma green cleanly with smooth anti-aliased edge ramp + despill
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    const maxRB = Math.max(r, b);
    const excess = g - maxRB;

    if (excess > 58 && g > 110) {
      // Pure chroma-key green background -> fully transparent
      d[i + 3] = 0;
    } else if (excess > 12 && g > 75) {
      // Soft anti-aliased fringe pixel -> feather alpha & despill green tint completely
      const t = Math.min(1, (excess - 12) / 46);
      // Slight smoothstep for crisp anime ink lines on pure black
      const alphaFactor = Math.max(0, 1 - t * t * (3 - 2 * t));
      d[i + 3] = Math.round(d[i + 3] * alphaFactor);
      d[i + 1] = Math.min(g, Math.round(maxRB + excess * 0.14));
      // Gently darken faint outer white/gray edge pixels so hair blends seamlessly on black
      if (alphaFactor < 0.65) {
        d[i] = Math.round(r * (0.72 + 0.28 * alphaFactor));
        d[i + 1] = Math.round(d[i + 1] * (0.72 + 0.28 * alphaFactor));
        d[i + 2] = Math.round(b * (0.72 + 0.28 * alphaFactor));
      }
    } else if (excess > 4 && g > 100) {
      // Subtle reflected green spill on white shirt sleeves or skin edges
      d[i + 1] = Math.round(maxRB + 4);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return { canvas, lidColor, width: w, height: h };
}

export function loadCutoutCharacter(
  url: string,
  skinSample: [number, number] = [0.495, 0.132],
  lidFallback = '#FBE5DC'
): Promise<ProcessedCutout> {
  const cached = cutoutCache.get(url);
  if (cached) return Promise.resolve(cached);

  const pending = inflight.get(url);
  if (pending) return pending;

  const p = new Promise<ProcessedCutout>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const processed = keyOutGreenScreen(img, skinSample, lidFallback);
      cutoutCache.set(url, processed);
      inflight.delete(url);
      resolve(processed);
    };
    img.onerror = (err) => {
      inflight.delete(url);
      reject(err);
    };
    img.src = url;
  });

  inflight.set(url, p);
  return p;
}

/**
 * Lightweight cached transparent thumbnail data URL for the Settings character gallery.
 */
export function useCutoutPreviewUrl(url: string): string | null {
  const [src, setSrc] = useState<string | null>(() => dataUrlCache.get(url) ?? null);

  useEffect(() => {
    const hit = dataUrlCache.get(url);
    if (hit) {
      setSrc(hit);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const thumb = keyOutGreenScreen(img, [0.5, 0.14], '#FBE5DC', 360);
      try {
        const dataUrl = thumb.canvas.toDataURL('image/png');
        dataUrlCache.set(url, dataUrl);
        if (!cancelled) setSrc(dataUrl);
      } catch {
        if (!cancelled) setSrc(url);
      }
    };
    img.src = url;
    return () => {
      cancelled = true;
    };
  }, [url]);

  return src;
}
