import { CATEGORY_MAP } from '../data/categories';
import { STUDIO_BACKDROP_MAP } from '../data/studio';
import { AppAISettings, CategoryId, GarmentCut, GarmentFabric, GarmentPattern, ItemSeason, Language, Outfit, StudioBackdrop, StyleSchoolId, WardrobeItem } from '../types';
import { mapHexToGarmentColor } from './colorTheory';
import { AnalyzedDraft } from './imageAnalysis';

export interface ServerCapabilities {
  ok: boolean;
  serverAiConfigured: boolean;
}

export async function checkServerCapabilities(): Promise<ServerCapabilities> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    if (!res.ok) return { ok: false, serverAiConfigured: false };
    return (await res.json()) as ServerCapabilities;
  } catch {
    return { ok: false, serverAiConfigured: false };
  }
}

export function isAiVisionConnected(settings: AppAISettings, serverAiConfigured: boolean): boolean {
  return Boolean(settings.geminiApiKey.trim()) || (settings.useServerProxy && serverAiConfigured);
}

/**
 * Enhances an on-device draft with real Gemini 2.5 Flash Vision analysis
 * when either the server proxy or user's own local API key is configured.
 * Preserves real cutoutImage, originalImage, and dHash.
 */
export async function enhanceDraftWithGeminiVision(
  draft: AnalyzedDraft,
  settings: AppAISettings,
  serverAiConfigured: boolean,
  lang: Language
): Promise<AnalyzedDraft> {
  const mimeMatch = draft.originalImage.match(/^data:([^;]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const b64 = draft.originalImage.replace(/^data:[^;]+;base64,/, '');

  const prompt = `You are a world-class luxury menswear archivist. Analyze this garment photo strictly and respond ONLY with valid JSON:
{"category":"tshirts_polos|shirts|sweatshirts|hoodies|knitwear|jackets|blazers|coats|trousers|jeans|shorts|shoes|watches|belts|bags|sunglasses|accessories","nameAr":"short elegant Arabic name","nameEn":"short elegant English name","primaryColorHex":"#RRGGBB","secondaryColorHex":"#RRGGBB or null","cut":"slim|regular|relaxed|tailored|oversized|cropped","pattern":"solid|striped|checked|plaid|herringbone|knit|printed|textured|logo","fabric":"cotton|linen|wool|cashmere|denim|leather|suede|silk|polyester|fleece|metal|unknown","formality":1,"season":"winter|summer|all","confidence":0.92,"needsConfirmation":false,"styles":["old_money","quiet_luxury"]}
Use formality 1 (very casual) to 5 (black tie formal). Return needsConfirmation=true if unsure. Language hint: ${lang}.`;

  let parsed: Record<string, any> | null = null;
  let source: 'gemini-server' | 'gemini-client' = 'gemini-client';

  if (settings.useServerProxy && serverAiConfigured) {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: draft.originalImage, mimeType, lang }),
    });
    if (!res.ok) throw new Error(`AI proxy error (${res.status})`);
    const data = await res.json();
    parsed = data.result;
    source = 'gemini-server';
  } else if (settings.geminiApiKey.trim()) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      settings.geminiApiKey.trim()
    )}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }, { inlineData: { mimeType, data: b64 } }],
          },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    parsed = JSON.parse(text);
    source = 'gemini-client';
  } else {
    return draft;
  }

  if (!parsed) return draft;

  const validCat = (CATEGORY_MAP[parsed.category as CategoryId] ? parsed.category : draft.category) as CategoryId;
  const primaryColor = parsed.primaryColorHex
    ? mapHexToGarmentColor(String(parsed.primaryColorHex))
    : draft.primaryColor;
  const secondaryColors = parsed.secondaryColorHex
    ? [mapHexToGarmentColor(String(parsed.secondaryColorHex))]
    : draft.secondaryColors;
  const conf = typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.85;

  return {
    ...draft,
    category: validCat,
    nameAr: parsed.nameAr || draft.nameAr,
    nameEn: parsed.nameEn || draft.nameEn,
    primaryColor,
    secondaryColors,
    cut: (parsed.cut || draft.cut) as GarmentCut,
    pattern: (parsed.pattern || draft.pattern) as GarmentPattern,
    fabric: (parsed.fabric || draft.fabric) as GarmentFabric,
    formality: Math.max(1, Math.min(5, Number(parsed.formality || draft.formality))),
    season: (['winter', 'summer', 'all'].includes(parsed.season) ? parsed.season : draft.season) as ItemSeason,
    styles: Array.isArray(parsed.styles) ? (parsed.styles.slice(0, 3) as StyleSchoolId[]) : draft.styles,
    confidence: conf,
    needsConfirmation: Boolean(parsed.needsConfirmation) || conf < 0.72,
    analysisSource: source,
  };
}

/** Optional deep stylist critique via Gemini */
export async function fetchGeminiStylistCritique(
  items: WardrobeItem[],
  outfitScore: number,
  lang: Language,
  settings: AppAISettings,
  serverAiConfigured: boolean
): Promise<string> {
  const listDesc = items
    .map(
      (i) =>
        `- ${CATEGORY_MAP[i.category].labelEn}: ${i.nameEn || i.name} (${i.primaryColor.nameEn}, fabric: ${i.fabric}, pattern: ${i.pattern}, formality: ${i.formality}/5)`
    )
    .join('\n');

  const prompt =
    lang === 'ar'
      ? `أنت ستايلست أزياء رجالية عالمي بمستوى مجلات GQ وLoro Piana. قيّم هذا الطقم بدقة وصدق (التقييم الحسابي الحالي ${outfitScore}/10):\n${listDesc}\n\nقدم في 3 نقاط مختصرة وراقية باللغة العربية: 1) روح الإطلالة والمناسبة الأنسب، 2) أدق نقطة قوة في الألوان والخامات، 3) نصيحة تنسيق عملية واحدة لرفعها لمستوى استثنائي.`
      : `You are an elite luxury menswear stylist (Savile Row / Milan level). Honestly critique this outfit (current engine score ${outfitScore}/10):\n${listDesc}\n\nIn 3 concise editorial points: 1) Aesthetic & ideal occasion, 2) Strongest color/fabric interplay, 3) One actionable styling tip to elevate it further.`;

  if (settings.useServerProxy && serverAiConfigured) {
    const res = await fetch('/api/ai/stylist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Proxy error');
    return data.text || '';
  }

  if (!settings.geminiApiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    settings.geminiApiKey.trim()
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.55 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/** Real Virtual Try-On image generation via Gemini Image model (when configured) */
export async function generateVirtualTryOn(
  userPhotoDataUrl: string,
  garments: WardrobeItem[],
  outfit: Pick<Outfit, 'style' | 'occasion' | 'season'>,
  settings: AppAISettings,
  serverAiConfigured: boolean
): Promise<{ imageDataUrl: string; note: string }> {
  const garmentDesc = garments
    .map(
      (g) =>
        `${CATEGORY_MAP[g.category].labelEn} in ${g.primaryColor.nameEn} (${g.primaryColor.hex}), ${g.fabric}, ${g.pattern}`
    )
    .join('; ');
  const instruction = `Create a photorealistic luxury menswear virtual try-on photograph. Keep the EXACT person's face, hair, skin tone, and body proportions from the first image unchanged. Dress him realistically in the provided clothing items: ${garmentDesc}. Preserve exact garment colors, textures, cuts, and fine details. Natural studio lighting, ${outfit.style.replace('_', ' ')} aesthetic, ${outfit.occasion} setting. Full or three-quarter body portrait.`;

  const garmentImages = garments.slice(0, 5).map((g) => (g.useCutout ? g.cutoutImage : g.originalImage));

  if (settings.useServerProxy && serverAiConfigured) {
    const res = await fetch('/api/ai/tryon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userPhotoBase64: userPhotoDataUrl, garmentImages, instruction }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'TRYON_FAILED');
    return { imageDataUrl: data.imageDataUrl, note: data.note || '' };
  }

  if (!settings.geminiApiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const parts: any[] = [{ text: instruction }];
  parts.push({
    inlineData: {
      mimeType: 'image/jpeg',
      data: userPhotoDataUrl.replace(/^data:[^;]+;base64,/, ''),
    },
  });
  for (const img of garmentImages) {
    const m = img.match(/^data:([^;]+);base64,/);
    parts.push({
      inlineData: {
        mimeType: m ? m[1] : 'image/jpeg',
        data: img.replace(/^data:[^;]+;base64,/, ''),
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp-image-generation:generateContent?key=${encodeURIComponent(
    settings.geminiApiKey.trim()
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
  const imgPart = data?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data);
  const textPart = data?.candidates?.[0]?.content?.parts?.find((p: any) => p.text);
  if (!imgPart) throw new Error(textPart?.text || 'NO_IMAGE_RETURNED');

  return {
    imageDataUrl: `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`,
    note: textPart?.text || '',
  };
}

/**
 * AI Studio Product Photo: Uses Gemini image generation (when API key is set)
 * to re-photograph a single garment floating/laid flat on a 100% seamless pure white
 * or warm beige studio background with zero clutter while preserving exact garment details.
 */
export async function generateStudioProductPhoto(
  imageDataUrl: string,
  backdrop: StudioBackdrop,
  settings: AppAISettings,
  serverAiConfigured: boolean
): Promise<string> {
  const bMeta = STUDIO_BACKDROP_MAP[backdrop === 'original' ? 'white' : backdrop];
  const instruction = `Transform this photo into an ultra-clean luxury menswear e-commerce studio product photograph. Isolate ONLY the single main clothing garment/shoe/accessory so it appears neatly centered, smoothed, and laid flat (or subtle ghost-mannequin floating 3D volume) on a 100% solid seamless ${bMeta.promptColor} background with zero texture, zero room details, zero hands, zero people, zero floor clutter, and zero hangers. Add only a very soft subtle natural contact shadow directly underneath the garment so it looks professionally photographed in a high-fashion studio. Preserve 100% exact original garment color, collar shape, buttons, zippers, pockets, stitching, fabric texture, and pattern with zero redesign, zero added text, and zero logos.`;

  if (settings.useServerProxy && serverAiConfigured) {
    const res = await fetch('/api/ai/studio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: imageDataUrl, instruction }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'STUDIO_AI_FAILED');
    return data.imageDataUrl;
  }

  if (!settings.geminiApiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const m = imageDataUrl.match(/^data:([^;]+);base64,/);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp-image-generation:generateContent?key=${encodeURIComponent(
    settings.geminiApiKey.trim()
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: instruction },
            {
              inlineData: {
                mimeType: m ? m[1] : 'image/jpeg',
                data: imageDataUrl.replace(/^data:[^;]+;base64,/, ''),
              },
            },
          ],
        },
      ],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
  const imgPart = data?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data);
  if (!imgPart) throw new Error('NO_IMAGE_RETURNED');
  return `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`;
}

