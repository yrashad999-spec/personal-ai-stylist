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
  cutoutSensitivity: number;
  bgRemovedOk: boolean;
  aiStudioEnhanced?: boolean;
  neuralCutoutDone?: boolean;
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
export async function resizeImageDataUrl(src: string, maxDim = 960): Promise<{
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
    dataUrl: canvas.toDataURL('image/jpeg', 0.86),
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
  const rMean = (r1 + r2) * 0.5;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

/** Cluster perimeter samples into up to 4 background color seeds (handles shadows & uneven light) */
function extractBackgroundSeeds(px: Uint8ClampedArray, w: number, h: number): [number, number, number][] {
  const samples: [number, number, number][] = [];
  const step = Math.max(2, Math.floor(Math.min(w, h) / 36));
  for (let x = 0; x < w; x += step) {
    for (const y of [1, 4, h - 5, h - 2]) {
      const i = (Math.max(0, Math.min(h - 1, y)) * w + x) * 4;
      samples.push([px[i], px[i + 1], px[i + 2]]);
    }
  }
  for (let y = 0; y < h; y += step) {
    for (const x of [1, 4, w - 5, w - 2]) {
      const i = (y * w + Math.max(0, Math.min(w - 1, x))) * 4;
      samples.push([px[i], px[i + 1], px[i + 2]]);
    }
  }

  // Greedy clustering of border colors so shaded left/right sides both seed cleanly
  const clusters: { sum: [number, number, number]; count: number; rep: [number, number, number] }[] = [];
  for (const s of samples) {
    let matched = false;
    for (const cl of clusters) {
      if (colorDist(s[0], s[1], s[2], cl.rep[0], cl.rep[1], cl.rep[2]) < 52) {
        cl.sum[0] += s[0];
        cl.sum[1] += s[1];
        cl.sum[2] += s[2];
        cl.count++;
        cl.rep = [cl.sum[0] / cl.count, cl.sum[1] / cl.count, cl.sum[2] / cl.count];
        matched = true;
        break;
      }
    }
    if (!matched) {
      clusters.push({ sum: [s[0], s[1], s[2]], count: 1, rep: [...s] });
    }
  }
  clusters.sort((a, b) => b.count - a.count);
  const minKeep = Math.max(2, Math.floor(samples.length * 0.06));
  return clusters
    .filter((c) => c.count >= minKeep)
    .slice(0, 4)
    .map((c) => c.rep);
}

function minSeedDist(r: number, g: number, b: number, seeds: [number, number, number][]): number {
  let best = Infinity;
  for (const [sr, sg, sb] of seeds) {
    const d = colorDist(r, g, b, sr, sg, sb);
    if (d < best) best = d;
  }
  return best;
}

/** Keeps only the primary connected foreground garment, deleting stray corner specks/clutter */
function keepLargestComponent(fgMask: Uint8Array, w: number, h: number): void {
  const labels = new Int32Array(w * h);
  const sizes: number[] = [0];
  let nextLabel = 1;
  const queue = new Int32Array(w * h);

  for (let i = 0; i < w * h; i++) {
    if (fgMask[i] === 0 || labels[i] !== 0) continue;
    const lbl = nextLabel++;
    let qStart = 0;
    let qEnd = 0;
    labels[i] = lbl;
    queue[qEnd++] = i;
    while (qStart < qEnd) {
      const idx = queue[qStart++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0 && fgMask[idx - 1] && !labels[idx - 1]) { labels[idx - 1] = lbl; queue[qEnd++] = idx - 1; }
      if (x < w - 1 && fgMask[idx + 1] && !labels[idx + 1]) { labels[idx + 1] = lbl; queue[qEnd++] = idx + 1; }
      if (y > 0 && fgMask[idx - w] && !labels[idx - w]) { labels[idx - w] = lbl; queue[qEnd++] = idx - w; }
      if (y < h - 1 && fgMask[idx + w] && !labels[idx + w]) { labels[idx + w] = lbl; queue[qEnd++] = idx + w; }
    }
    sizes.push(qEnd);
  }

  if (nextLabel <= 2) return;
  let maxSize = 0;
  for (let l = 1; l < sizes.length; l++) {
    if (sizes[l] > maxSize) maxSize = sizes[l];
  }
  // Keep main garment AND any significant pair component (e.g. left + right shoe = >= 16% of largest!)
  const keepThresh = Math.max(40, Math.round(maxSize * 0.16));
  for (let i = 0; i < w * h; i++) {
    if (fgMask[i] && sizes[labels[i]] < keepThresh) {
      fgMask[i] = 0;
    }
  }
}

/** Close tiny internal pinholes inside the garment silhouette (e.g. white buttons or light creases) */
function fillEnclosedSmallHoles(fgMask: Uint8Array, w: number, h: number): void {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  const maxHoleSize = Math.round(w * h * 0.015);

  for (let i = 0; i < w * h; i++) {
    if (fgMask[i] === 1 || visited[i]) continue;
    let qStart = 0;
    let qEnd = 0;
    let touchesBorder = false;
    visited[i] = 1;
    queue[qEnd++] = i;
    while (qStart < qEnd) {
      const idx = queue[qStart++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x === 0 || x === w - 1 || y === 0 || y === h - 1) touchesBorder = true;
      if (x > 0 && !fgMask[idx - 1] && !visited[idx - 1]) { visited[idx - 1] = 1; queue[qEnd++] = idx - 1; }
      if (x < w - 1 && !fgMask[idx + 1] && !visited[idx + 1]) { visited[idx + 1] = 1; queue[qEnd++] = idx + 1; }
      if (y > 0 && !fgMask[idx - w] && !visited[idx - w]) { visited[idx - w] = 1; queue[qEnd++] = idx - w; }
      if (y < h - 1 && !fgMask[idx + w] && !visited[idx + w]) { visited[idx + w] = 1; queue[qEnd++] = idx + w; }
    }
    if (!touchesBorder && qEnd <= maxHoleSize) {
      for (let k = 0; k < qEnd; k++) fgMask[queue[k]] = 1;
    }
  }
}

/**
 * Studio-grade on-device subject isolation:
 * 1. Multi-seed border clustering handles shadows & gradients across floors/walls/beds
 * 2. Edge-aware adaptive flood fill preserves collars, cuffs, and pale shirts
 * 3. Largest-component filter deletes stray specks (keeps both shoes of a pair!)
 * 4. Hole-closing preserves buttons & internal details
 * 5. Anti-aliased alpha feathering + subtle color/exposure polish
 * 6. Centered on a uniform luxury studio canvas (transparent PNG so white/beige/ivory
 *    backdrops switch instantaneously everywhere in the app!)
 */
export function removeBackgroundCanvas(
  sourceCanvas: HTMLCanvasElement,
  sensitivity = 52
): {
  cutoutDataUrl: string;
  foregroundMask: Uint8Array;
  width: number;
  height: number;
  foregroundRatio: number;
  bboxAspect: number;
  bgRemovedOk: boolean;
} {
  const scale = Math.min(1, 640 / Math.max(sourceCanvas.width, sourceCanvas.height));
  const w = Math.max(1, Math.round(sourceCanvas.width * scale));
  const h = Math.max(1, Math.round(sourceCanvas.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(sourceCanvas, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const px = imgData.data;

  // Map sensitivity (10..95) cleanly to perceptual color threshold
  const clampedSens = Math.max(10, Math.min(95, sensitivity));
  const hardThreshold = 26 + clampedSens * 0.92; // ~35..113 (at 52 => ~74)
  const localStepTol = 20 + clampedSens * 0.28;  // gradient barrier along garment edge

  const seeds = extractBackgroundSeeds(px, w, h);
  const fgMask = new Uint8Array(w * h);
  fgMask.fill(1);

  if (seeds.length > 0) {
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qStart = 0;
    let qEnd = 0;

    const trySeed = (idx: number) => {
      if (visited[idx]) return;
      const p = idx * 4;
      if (minSeedDist(px[p], px[p + 1], px[p + 2], seeds) < hardThreshold) {
        visited[idx] = 1;
        fgMask[idx] = 0;
        queue[qEnd++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x);
      trySeed((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      trySeed(y * w);
      trySeed(y * w + (w - 1));
    }

    const checkNeighbor = (curIdx: number, nIdx: number) => {
      if (visited[nIdx]) return;
      visited[nIdx] = 1;
      const cp = curIdx * 4;
      const np = nIdx * 4;
      const seedD = minSeedDist(px[np], px[np + 1], px[np + 2], seeds);
      const stepD = colorDist(px[cp], px[cp + 1], px[cp + 2], px[np], px[np + 1], px[np + 2]);
      // Allow background flood only if close to border clusters OR smooth gradient continuing background shadow
      if (seedD < hardThreshold || (seedD < hardThreshold * 1.45 && stepD < localStepTol)) {
        fgMask[nIdx] = 0;
        queue[qEnd++] = nIdx;
      }
    };

    while (qStart < qEnd) {
      const idx = queue[qStart++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) checkNeighbor(idx, idx - 1);
      if (x < w - 1) checkNeighbor(idx, idx + 1);
      if (y > 0) checkNeighbor(idx, idx - w);
      if (y < h - 1) checkNeighbor(idx, idx + w);
    }

    // Clean stray blobs & tiny interior holes
    keepLargestComponent(fgMask, w, h);
    fillEnclosedSmallHoles(fgMask, w, h);

    // 1-pass soft edge feathering + halo decontamination
    const avgSeed = seeds[0];
    let minX = w, minY = h, maxX = 0, maxY = 0, fgCount = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (fgMask[idx] === 0) {
          px[p + 3] = 0;
        } else {
          let bgNeighbors = 0;
          if (x > 0 && fgMask[idx - 1] === 0) bgNeighbors++;
          if (x < w - 1 && fgMask[idx + 1] === 0) bgNeighbors++;
          if (y > 0 && fgMask[idx - w] === 0) bgNeighbors++;
          if (y < h - 1 && fgMask[idx + w] === 0) bgNeighbors++;

          if (bgNeighbors > 0) {
            const d = minSeedDist(px[p], px[p + 1], px[p + 2], seeds);
            const alphaFactor = Math.max(0.28, Math.min(1, (d - hardThreshold * 0.55) / (hardThreshold * 0.85)));
            px[p + 3] = Math.round(alphaFactor * 255 - bgNeighbors * 14);
            // Gently decontaminate edge pixel tint away from background color
            if (d < hardThreshold * 1.25 && alphaFactor < 0.85) {
              const pull = 0.14;
              px[p] = Math.max(0, Math.min(255, Math.round(px[p] - (avgSeed[0] - px[p]) * pull)));
              px[p + 1] = Math.max(0, Math.min(255, Math.round(px[p + 1] - (avgSeed[1] - px[p + 1]) * pull)));
              px[p + 2] = Math.max(0, Math.min(255, Math.round(px[p + 2] - (avgSeed[2] - px[p + 2]) * pull)));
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
    if (fgRatio >= 0.05 && fgRatio <= 0.96 && maxX > minX && maxY > minY) {
      ctx.putImageData(imgData, 0, 0);
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;

      // Center cleanly on a uniform studio transparent canvas with breathing room
      const padX = Math.round(cw * 0.06);
      const padY = Math.round(ch * 0.06);
      const out = document.createElement('canvas');
      out.width = cw + padX * 2;
      out.height = ch + padY * 2;
      const octx = out.getContext('2d')!;
      octx.drawImage(canvas, minX, minY, cw, ch, padX, padY, cw, ch);

      return {
        cutoutDataUrl: out.toDataURL('image/png'),
        foregroundMask: fgMask,
        width: w,
        height: h,
        foregroundRatio: fgRatio,
        bboxAspect: ch / Math.max(1, cw),
        bgRemovedOk: true,
      };
    }
  }

  return {
    cutoutDataUrl: canvas.toDataURL('image/png'),
    foregroundMask: fgMask,
    width: w,
    height: h,
    foregroundRatio: 1,
    bboxAspect: h / Math.max(1, w),
    bgRemovedOk: false,
  };
}

/** Live helper: recompute clean studio cutout from an existing originalImage data URL when user slides strength */
export async function recomputeStudioCutout(
  originalDataUrl: string,
  sensitivity: number
): Promise<{ cutoutImage: string; bgRemovedOk: boolean }> {
  const { canvas } = await resizeImageDataUrl(originalDataUrl, 920);
  const res = removeBackgroundCanvas(canvas, sensitivity);
  return { cutoutImage: res.cutoutDataUrl, bgRemovedOk: res.bgRemovedOk };
}

/** Render a garment exported onto a seamless solid pure-white or pure-beige studio JPG (great for download/sharing!) */
export async function renderStudioCardDataUrl(
  cutoutDataUrl: string,
  backdropHex: '#FFFFFF' | '#EDE5D8' | '#F6F2EA' = '#FFFFFF',
  addShadow = true
): Promise<string> {
  const img = await loadImageElement(cutoutDataUrl);
  const W = 720;
  const H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = backdropHex;
  ctx.fillRect(0, 0, W, H);

  const scale = Math.min((W * 0.78) / Math.max(1, img.width), (H * 0.78) / Math.max(1, img.height));
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2 - 8;

  if (addShadow) {
    // Subtle luxury floor contact shadow under the floating/laid-flat garment
    ctx.save();
    const sy = dy + dh + 14;
    const grad = ctx.createRadialGradient(W / 2, sy, 8, W / 2, sy, dw * 0.42);
    grad.addColorStop(0, 'rgba(28, 22, 16, 0.14)');
    grad.addColorStop(1, 'rgba(28, 22, 16, 0)');
    ctx.fillStyle = grad;
    ctx.scale(1, 0.22);
    ctx.beginPath();
    ctx.arc(W / 2, sy / 0.22, dw * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.shadowColor = 'rgba(20, 16, 12, 0.14)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 12;
  }

  ctx.drawImage(img, dx, dy, dw, dh);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/** Extract garment primary & secondary colors strictly from opaque pixels of a transparent PNG cutout */
export async function extractColorsFromCutoutDataUrl(
  cutoutDataUrl: string
): Promise<{ primary: GarmentColor; secondary: GarmentColor[]; patternVariance: number }> {
  const { canvas, width, height } = await resizeImageDataUrl(cutoutDataUrl, 240);
  const ctx = canvas.getContext('2d')!;
  const px = ctx.getImageData(0, 0, width, height).data;
  const fgMask = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    fgMask[i] = px[i * 4 + 3] >= 128 ? 1 : 0;
  }
  return extractGarmentColors(canvas, fgMask, width, height);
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
  if (aspectRatio < 0.58) return { category: 'shoes', confidence: 0.36 };
  if (aspectRatio > 1.55) return { category: 'trousers', confidence: 0.38 };
  return { category: 'shirts', confidence: 0.32 };
}

export async function analyzeImageOnDevice(
  file: File,
  removeBg = true,
  sensitivity = 52
): Promise<AnalyzedDraft> {
  const rawUrl = await fileToDataUrl(file);
  const { dataUrl, canvas } = await resizeImageDataUrl(rawUrl, 960);
  const dHash = computeDHash(canvas);

  const bgResult = removeBg
    ? removeBackgroundCanvas(canvas, sensitivity)
    : {
        cutoutDataUrl: dataUrl,
        foregroundMask: new Uint8Array(64 * 64).fill(1),
        width: 64,
        height: 64,
        foregroundRatio: 1,
        bboxAspect: canvas.height / Math.max(1, canvas.width),
        bgRemovedOk: false,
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
    needsConfirmation: confidence < 0.72,
    analysisSource: 'on-device',
    aspectRatio: bgResult.bboxAspect,
    cutoutSensitivity: sensitivity,
    bgRemovedOk: bgResult.bgRemovedOk,
  };
}
