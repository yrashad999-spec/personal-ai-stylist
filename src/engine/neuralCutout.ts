/**
 * Real On-Device Deep-Learning Background Removal (IS-Net via @imgly/background-removal)
 * Runs 100% locally in the user's phone/browser — zero API key, zero cloud uploads of user photos!
 * Handles messy bedrooms, patterned beds, wooden floors, hands, walls, hangers, and mixed lighting.
 */

export interface NeuralCutoutProgress {
  stage: 'downloading_model' | 'segmenting' | 'finishing';
  percent: number; // 0..100
}

export interface NeuralCutoutResult {
  cutoutImage: string;      // Clean tight-cropped transparent PNG centered for studio white/beige display
  foregroundRatio: number;
  bboxAspect: number;
  width: number;
  height: number;
}

function loadImgFromBlobOrUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = src;
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, base64] = dataUrl.split(',');
  const mimeMatch = meta.match(/:([^;]+);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/**
 * Strips tiny stray floating noise pixels, tightly trims empty margins around the garment,
 * and centers it cleanly with balanced studio breathing room on a crisp transparent canvas.
 */
async function polishAndCenterCutout(blob: Blob): Promise<NeuralCutoutResult> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImgFromBlobOrUrl(objUrl);
    const scale = Math.min(1, 820 / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const px = imgData.data;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let fgCount = 0;

    // Clean faint semi-transparent background dust (alpha < 26)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const a = px[p + 3];
        if (a < 26) {
          px[p + 3] = 0;
        } else {
          // Gently snap strong garment pixels to crisp opacity
          if (a > 218) px[p + 3] = 255;
          fgCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (fgCount < 20 || maxX <= minX || maxY <= minY) {
      throw new Error('EMPTY_SEGMENTATION');
    }

    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;

    // Place tightly cropped garment centered on a generous uniform studio frame
    const padX = Math.round(cw * 0.05);
    const padY = Math.round(ch * 0.05);
    const out = document.createElement('canvas');
    out.width = cw + padX * 2;
    out.height = ch + padY * 2;
    const octx = out.getContext('2d')!;
    octx.drawImage(canvas, minX, minY, cw, ch, padX, padY, cw, ch);

    return {
      cutoutImage: out.toDataURL('image/png'),
      foregroundRatio: fgCount / (w * h),
      bboxAspect: ch / Math.max(1, cw),
      width: out.width,
      height: out.height,
    };
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Downscales input slightly before feeding to IS-Net so mobile CPUs finish in seconds cleanly.
 */
async function prepareInputBlob(source: File | string): Promise<Blob> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await loadImgFromBlobOrUrl(url);
    const scale = Math.min(1, 900 / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    const resizedUrl = canvas.toDataURL('image/jpeg', 0.9);
    return dataUrlToBlob(resizedUrl);
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url);
  }
}

/**
 * Runs real IS-Net neural segmentation in the browser/phone.
 * First run downloads the compact 44 MB quantized model (`isnet_quint8`) once & caches it.
 * Subsequent runs execute instantly offline on the device.
 */
export async function runNeuralBackgroundRemoval(
  source: File | string,
  onProgress?: (p: NeuralCutoutProgress) => void
): Promise<NeuralCutoutResult> {
  onProgress?.({ stage: 'downloading_model', percent: 5 });

  const { removeBackground } = await import('@imgly/background-removal');
  const inputBlob = await prepareInputBlob(source);

  const outBlob = await removeBackground(inputBlob, {
    publicPath: 'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/',
    model: 'isnet_quint8',
    device: 'cpu',
    proxyToWorker: false,
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (key: string, current: number, total: number) => {
      const ratio = total > 0 ? Math.min(1, current / total) : 0;
      if (key.includes('fetch')) {
        onProgress?.({
          stage: 'downloading_model',
          percent: Math.round(5 + ratio * 55),
        });
      } else {
        onProgress?.({
          stage: 'segmenting',
          percent: Math.round(60 + ratio * 32),
        });
      }
    },
  });

  onProgress?.({ stage: 'finishing', percent: 95 });
  const result = await polishAndCenterCutout(outBlob);
  onProgress?.({ stage: 'finishing', percent: 100 });
  return result;
}
