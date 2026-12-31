export interface AlbumPalette {
  accentRgb: string;
  gradient: [string, string];
}

const paletteCache = new Map<string, AlbumPalette>();

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(h + 1 / 3) * 255),
    Math.round(hue2rgb(h) * 255),
    Math.round(hue2rgb(h - 1 / 3) * 255),
  ];
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Extract a vibrant 2-tone ambient gradient + accent RGB directly from an album cover data URL.
 * Samples a tiny 24x24 canvas (<1ms, zero network/CORS taint) and caches per cover key.
 */
export async function extractAlbumPalette(cacheKey: string, dataUrl: string): Promise<AlbumPalette | null> {
  const sig = `${cacheKey}:${dataUrl.length}:${dataUrl.slice(-24)}`;
  const hit = paletteCache.get(sig);
  if (hit) return hit;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('cover decode failed'));
      el.src = dataUrl;
    });

    const size = 24;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size).data;

    // 12 hue buckets weighted by saturation & mid-luminance so vivid album hues dominate over gray/black
    const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    let totalR = 0;
    let totalG = 0;
    let totalB = 0;
    let totalW = 0;

    for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3];
      if (a < 180) continue;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const [h, s, l] = rgbToHsl(r, g, b);

      // Ignore near-black & near-white background pixels
      if (l < 0.08 || l > 0.94) continue;

      const midLWeight = 1 - Math.abs(l - 0.52) * 1.4;
      const wAll = Math.max(0.1, midLWeight);
      totalR += r * wAll;
      totalG += g * wAll;
      totalB += b * wAll;
      totalW += wAll;

      if (s < 0.14) continue;
      const idx = Math.floor(h * 12) % 12;
      const w = (0.3 + s * 1.8) * Math.max(0.15, midLWeight);
      bins[idx].w += w;
      bins[idx].r += r * w;
      bins[idx].g += g * w;
      bins[idx].b += b * w;
    }

    const sorted = [...bins].filter((b) => b.w > 0).sort((a, b) => b.w - a.w);
    let pRgb: [number, number, number];
    let sRgb: [number, number, number];

    if (sorted.length > 0) {
      const top = sorted[0];
      const avg1: [number, number, number] = [top.r / top.w, top.g / top.w, top.b / top.w];
      const [h1, s1, l1] = rgbToHsl(avg1[0], avg1[1], avg1[2]);
      // Slightly boost vividness so dark/light glass notch glow matches album artwork richly
      pRgb = hslToRgb(h1, Math.min(0.92, Math.max(0.45, s1 * 1.15)), Math.min(0.62, Math.max(0.36, l1)));

      if (sorted.length > 1 && sorted[1].w >= top.w * 0.22) {
        const second = sorted[1];
        const avg2: [number, number, number] = [second.r / second.w, second.g / second.w, second.b / second.w];
        const [h2, s2, l2] = rgbToHsl(avg2[0], avg2[1], avg2[2]);
        sRgb = hslToRgb(h2, Math.min(0.9, Math.max(0.4, s2 * 1.1)), Math.min(0.7, Math.max(0.46, l2 + 0.08)));
      } else {
        sRgb = hslToRgb((h1 + 0.07) % 1, Math.min(0.88, Math.max(0.42, s1)), Math.min(0.72, pRgb[1] / 255 * 0.3 + 0.45));
      }
    } else if (totalW > 0) {
      // Monochrome cover fallback (warm/cool neutral gray tint instead of forced blue!)
      const ar = totalR / totalW;
      const ag = totalG / totalW;
      const ab = totalB / totalW;
      pRgb = [Math.min(200, Math.max(85, ar)), Math.min(200, Math.max(85, ag)), Math.min(200, Math.max(85, ab))];
      sRgb = [Math.min(230, pRgb[0] + 32), Math.min(230, pRgb[1] + 32), Math.min(230, pRgb[2] + 32)];
    } else {
      return null;
    }

    const palette: AlbumPalette = {
      accentRgb: `${Math.round(pRgb[0])}, ${Math.round(pRgb[1])}, ${Math.round(pRgb[2])}`,
      gradient: [toHex(pRgb[0], pRgb[1], pRgb[2]), toHex(sRgb[0], sRgb[1], sRgb[2])],
    };
    if (paletteCache.size > 40) paletteCache.clear();
    paletteCache.set(sig, palette);
    return palette;
  } catch {
    return null;
  }
}
