import { CATEGORY_MAP, CATEGORIES } from '../data/categories';
import {
  CategoryId,
  GarmentColor,
  GarmentCut,
  GarmentFabric,
  GarmentPattern,
  ItemSeason,
  StyleSchoolId,
} from '../types';
import { mapHexToGarmentColor, rgbToHex } from './colorTheory';

export interface AnalyzedDraft {
  originalImage: string;
  cutoutImage: string;
  primaryColor: GarmentColor;
  secondaryColors: GarmentColor[];
  category: CategoryId;
  nameAr: string;
  nameEn: string;
  cut: GarmentCut;
  pattern: GarmentPattern;
  fabric: GarmentFabric;
  formality: number;
  season: ItemSeason;
  styles: StyleSchoolId[];
  dHash: string;
  confidence: number;
  needsConfirmation: boolean;
  analysisSource: 'on-device' | 'gemini-client' | 'gemini-server';
  aspectRatio: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = src;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

/** Resize uploaded photo cleanly to keep IndexedDB nimble on phones */
export async function resizeImageDataUrl(src: string, maxDim = 920): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  canvas: HTMLCanvasElement;
}> {
  const img = await loadImageElement(src);
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, width, height);
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.84),
    width,
    height,
    canvas,
  };
}

/** Compute 64-bit difference hash (dHash) for real perceptual duplicate detection */
export function computeDHash(canvas: HTMLCanvasElement): string {
  const w = 9;
  const h = 8;
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d')!;
  ctx.drawImage(canvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  };
  let bits = '';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w - 1; x++) {
      bits += gray(x, y) > gray(x + 1, y) ? '1' : '0';
    }
  }
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

export function hammingDistanceHex(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      dist += x & 1;
      x >>= 1;
    }
  }
  return dist;
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Weighted RGB perceptual distance
  const rMean = (r1 + r2) * 0.5;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

/**
 * Border-sampled flood-fill background remover with soft edge feathering
 * and tight auto-crop — preserves original garment colors & textures.
 */
export function removeBackgroundCanvas(sourceCanvas: HTMLCanvasElement): {
  cutoutDataUrl: string;
  foregroundMask: Uint8Array;
  width: number;
  height: number;
  foregroundRatio: number;
  bboxAspect: number;
} {
  const scale = Math.min(1, 560 / Math.max(sourceCanvas.width, sourceCanvas.height));
  const w = Math.max(1, Math.round(sourceCanvas.width * scale));
  const h = Math.max(1, Math.round(sourceCanvas.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(sourceCanvas, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const px = imgData.data;

  // Sample perimeter points to estimate studio/wall background color clusters
  const borderSamples: [number, number, number][] = [];
  const step = Math.max(2, Math.floor(Math.min(w, h) / 28));
  for (let x = 0; x < w; x += step) {
    for (const y of [2, h - 3]) {
      const i = (y * w + x) * 4;
      borderSamples.push([px[i], px[i + 1], px[i + 2]]);
    }
  }
  for (let y = 0; y < h; y += step) {
    for (const x of [2, w - 3]) {
      const i = (y * w + x) * 4;
      borderSamples.push([px[i], px[i + 1], px[i + 2]]);
    }
  }

  // Median background color + check variance
  const rs = borderSamples.map((c) => c[0]).sort((a, b) => a - b);
  const gs = borderSamples.map((c) => c[1]).sort((a, b) => a - b);
  const bs = borderSamples.map((c) => c[2]).sort((a, b) => a - b);
  const mid = Math.floor(borderSamples.length / 2);
  const bgR = rs[mid] ?? 240;
  const bgG = gs[mid] ?? 240;
  const bgB = bs[mid] ?? 240;

  let matchingBorder = 0;
  for (const [r, g, b] of borderSamples) {
    if (colorDist(r, g, b, bgR, bgG, bgB) < 75) matchingBorder++;
  }
  const uniformBgConfidence = matchingBorder / Math.max(1, borderSamples.length);

  // If background is extremely busy (very low uniformity), gently return original
  const fgMask = new Uint8Array(w * h);
  fgMask.fill(1);

  if (uniformBgConfidence >= 0.42) {
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qStart = 0;
    let qEnd = 0;
    const hardThreshold = uniformBgConfidence > 0.78 ? 64 : 52;

    const push = (idx: number) => {
      if (visited[idx]) return;
      visited[idx] = 1;
      const p = idx * 4;
      const d = colorDist(px[p], px[p + 1], px[p + 2], bgR, bgG, bgB);
      if (d < hardThreshold) {
        fgMask[idx] = 0;
        queue[qEnd++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      push(x);
      push((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      push(y * w);
      push(y * w + (w - 1));
    }

    while (qStart < qEnd) {
      const idx = queue[qStart++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) push(idx - 1);
      if (x < w - 1) push(idx + 1);
      if (y > 0) push(idx - w);
      if (y < h - 1) push(idx + w);
    }

    // Apply alpha + soft edge feathering
    let minX = w,
      minY = h,
      maxX = 0,
      maxY = 0,
      fgCount = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (fgMask[idx] === 0) {
          px[p + 3] = 0;
        } else {
          // Check neighbor bg for soft feathering
          const isEdge =
            (x > 0 && fgMask[idx - 1] === 0) ||
            (x < w - 1 && fgMask[idx + 1] === 0) ||
            (y > 0 && fgMask[idx - w] === 0) ||
            (y < h - 1 && fgMask[idx + w] === 0);
          if (isEdge) {
            const d = colorDist(px[p], px[p + 1], px[p + 2], bgR, bgG, bgB);
            if (d < hardThreshold + 32) {
              px[p + 3] = Math.round(Math.max(40, Math.min(255, ((d - hardThreshold) / 32) * 255)));
            }
          }
          fgCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const fgRatio = fgCount / (w * h);
    if (fgRatio >= 0.08 && fgRatio <= 0.94 && maxX > minX && maxY > minY) {
      ctx.putImageData(imgData, 0, 0);
      const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.06);
      const cx = Math.max(0, minX - pad);
      const cy = Math.max(0, minY - pad);
      const cw = Math.min(w - cx, maxX - minX + pad * 2);
      const ch = Math.min(h - cy, maxY - minY + pad * 2);

      const out = document.createElement('canvas');
      out.width = cw;
      out.height = ch;
      const octx = out.getContext('2d')!;
      octx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);

      return {
        cutoutDataUrl: out.toDataURL('image/png'),
        foregroundMask: fgMask,
        width: w,
        height: h,
        foregroundRatio: fgRatio,
        bboxAspect: ch / Math.max(1, cw),
      };
    }
  }

  return {
    cutoutDataUrl: canvas.toDataURL('image/jpeg', 0.84),
    foregroundMask: fgMask,
    width: w,
    height: h,
    foregroundRatio: 1,
    bboxAspect: h / Math.max(1, w),
  };
}

/** Real K-means dominant & secondary color extraction strictly from foreground pixels */
export function extractGarmentColors(
  sourceCanvas: HTMLCanvasElement,
  fgMask: Uint8Array,
  maskW: number,
  maskH: number
): { primary: GarmentColor; secondary: GarmentColor[]; patternVariance: number } {
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = maskW;
  sampleCanvas.height = maskH;
  const ctx = sampleCanvas.getContext('2d')!;
  ctx.drawImage(sourceCanvas, 0, 0, maskW, maskH);
  const px = ctx.getImageData(0, 0, maskW, maskH).data;

  const samples: [number, number, number][] = [];
  const stride = Math.max(1, Math.floor((maskW * maskH) / 1400));
  for (let i = 0; i < maskW * maskH; i += stride) {
    if (fgMask[i] === 0) continue;
    const p = i * 4;
    if (px[p + 3] < 128) continue;
    samples.push([px[p], px[p + 1], px[p + 2]]);
  }
  if (samples.length < 12) {
    return {
      primary: mapHexToGarmentColor('#232426'),
      secondary: [],
      patternVariance: 0,
    };
  }

  // Initialize 4 centroids spread across luminance
  const sorted = [...samples].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  const centroids: [number, number, number][] = [
    [...sorted[Math.floor(sorted.length * 0.2)]] as [number, number, number],
    [...sorted[Math.floor(sorted.length * 0.5)]] as [number, number, number],
    [...sorted[Math.floor(sorted.length * 0.78)]] as [number, number, number],
    [...sorted[Math.floor(sorted.length * 0.92)]] as [number, number, number],
  ];

  const counts = [0, 0, 0, 0];
  for (let iter = 0; iter < 6; iter++) {
    const sums = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    counts.fill(0);
    for (const [r, g, b] of samples) {
      let bestK = 0;
      let bestD = Infinity;
      for (let k = 0; k < 4; k++) {
        const d = colorDist(r, g, b, centroids[k][0], centroids[k][1], centroids[k][2]);
        if (d < bestD) {
          bestD = d;
          bestK = k;
        }
      }
      sums[bestK][0] += r;
      sums[bestK][1] += g;
      sums[bestK][2] += b;
      counts[bestK]++;
    }
    for (let k = 0; k < 4; k++) {
      if (counts[k] > 0) {
        centroids[k] = [
          sums[k][0] / counts[k],
          sums[k][1] / counts[k],
          sums[k][2] / counts[k],
        ];
      }
    }
  }

  const clusters = centroids
    .map((rgb, k) => ({ rgb, count: counts[k] }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  const primaryHex = rgbToHex({
    r: clusters[0].rgb[0],
    g: clusters[0].rgb[1],
    b: clusters[0].rgb[2],
  });
  const primary = mapHexToGarmentColor(primaryHex);

  const secondary: GarmentColor[] = [];
  for (const cl of clusters.slice(1)) {
    const share = cl.count / samples.length;
    if (share < 0.14) continue;
    const d = colorDist(
      cl.rgb[0],
      cl.rgb[1],
      cl.rgb[2],
      clusters[0].rgb[0],
      clusters[0].rgb[1],
      clusters[0].rgb[2]
    );
    if (d > 58) {
      secondary.push(
        mapHexToGarmentColor(rgbToHex({ r: cl.rgb[0], g: cl.rgb[1], b: cl.rgb[2] }))
      );
    }
  }

  // Estimate surface color variance to detect patterned vs solid
  let varSum = 0;
  for (const [r, g, b] of samples) {
    varSum += colorDist(r, g, b, clusters[0].rgb[0], clusters[0].rgb[1], clusters[0].rgb[2]);
  }
  const patternVariance = varSum / samples.length;

  return { primary, secondary: secondary.slice(0, 2), patternVariance };
}

function guessCategoryFromFilenameAndShape(
  filename: string,
  aspectRatio: number
): { category: CategoryId; confidence: number } {
  const lower = filename.toLowerCase();
  for (const cat of CATEGORIES) {
    for (const kw of cat.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        return { category: cat.id, confidence: 0.78 };
      }
    }
  }
  // Honest low-confidence fallback based solely on garment bounding aspect ratio
  if (aspectRatio < 0.58) return { category: 'shoes', confidence: 0.36 };
  if (aspectRatio > 1.55) return { category: 'trousers', confidence: 0.38 };
  return { category: 'shirts', confidence: 0.32 };
}

export async function analyzeImageOnDevice(file: File, removeBg = true): Promise<AnalyzedDraft> {
  const rawUrl = await fileToDataUrl(file);
  const { dataUrl, canvas } = await resizeImageDataUrl(rawUrl, 920);
  const dHash = computeDHash(canvas);

  const bgResult = removeBg
    ? removeBackgroundCanvas(canvas)
    : {
        cutoutDataUrl: dataUrl,
        foregroundMask: new Uint8Array(64 * 64).fill(1),
        width: 64,
        height: 64,
        foregroundRatio: 1,
        bboxAspect: canvas.height / Math.max(1, canvas.width),
      };

  const { primary, secondary, patternVariance } = extractGarmentColors(
    canvas,
    bgResult.foregroundMask,
    bgResult.width,
    bgResult.height
  );

  const { category, confidence } = guessCategoryFromFilenameAndShape(
    file.name || '',
    bgResult.bboxAspect
  );
  const meta = CATEGORY_MAP[category];
  const pattern: GarmentPattern =
    patternVariance > 82 ? 'printed' : patternVariance > 52 ? 'textured' : 'solid';

  return {
    originalImage: dataUrl,
    cutoutImage: bgResult.cutoutDataUrl,
    primaryColor: primary,
    secondaryColors: secondary,
    category,
    nameAr: `${primary.nameAr} — ${meta.labelAr}`,
    nameEn: `${primary.nameEn} ${meta.labelEn}`,
    cut: 'regular',
    pattern,
    fabric: meta.defaultFabric,
    formality: meta.defaultFormality,
    season: meta.defaultSeason,
    styles: meta.preferredStyles.slice(0, 3),
    dHash,
    confidence,
    // Always ask user confirmation when on-device certainty is below 0.72!
    needsConfirmation: confidence < 0.72,
    analysisSource: 'on-device',
    aspectRatio: bgResult.bboxAspect,
  };
}
