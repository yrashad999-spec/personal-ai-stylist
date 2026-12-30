import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}'));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function callGemini(apiKey, model, payload) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = data?.error?.message || `Gemini API HTTP ${response.status}`;
    const err = new Error(msg);
    err.status = response.status;
    throw err;
  }
  return data;
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = reqUrl.pathname;

  // Health & API capability check (never reveals keys!)
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      serverAiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  }

  // Server-side protected Gemini proxy for garment classification
  if (pathname === '/api/ai/analyze' && req.method === 'POST') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return sendJson(res, 503, { error: 'SERVER_AI_NOT_CONFIGURED' });
    }
    try {
      const { imageBase64, mimeType, lang } = await readJsonBody(req);
      if (!imageBase64) return sendJson(res, 400, { error: 'MISSING_IMAGE' });
      const data = await callGemini(apiKey, 'gemini-2.5-flash', {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `You are an elite luxury menswear archivist. Analyze this garment photo and respond strictly with valid JSON matching:
{"category":"tshirts_polos|shirts|sweatshirts|hoodies|knitwear|jackets|blazers|coats|trousers|jeans|shorts|shoes|watches|belts|bags|sunglasses|accessories","nameAr":"short Arabic name","nameEn":"short English name","primaryColorHex":"#RRGGBB","secondaryColorHex":"#RRGGBB or null","cut":"slim|regular|relaxed|tailored|oversized|cropped","pattern":"solid|striped|checked|plaid|herringbone|knit|printed|textured|logo","fabric":"cotton|linen|wool|cashmere|denim|leather|suede|silk|polyester|fleece|metal|unknown","formality":1,"season":"winter|summer|all","confidence":0.9,"needsConfirmation":false,"styles":["old_money","quiet_luxury"]}
Use formality 1 (very casual) to 5 (black tie/formal). Language hint: ${lang || 'ar'}.`,
              },
              {
                inlineData: {
                  mimeType: mimeType || 'image/jpeg',
                  data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
                },
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      });
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return sendJson(res, 200, { result: JSON.parse(text), provider: 'gemini-server' });
    } catch (err) {
      return sendJson(res, err.status || 500, { error: err.message });
    }
  }

  // Server-side protected Gemini proxy for deep outfit styling critique
  if (pathname === '/api/ai/stylist' && req.method === 'POST') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return sendJson(res, 503, { error: 'SERVER_AI_NOT_CONFIGURED' });
    }
    try {
      const { prompt } = await readJsonBody(req);
      const data = await callGemini(apiKey, 'gemini-2.5-flash', {
        contents: [{ role: 'user', parts: [{ text: String(prompt || '') }] }],
        generationConfig: { temperature: 0.5 },
      });
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return sendJson(res, 200, { text, provider: 'gemini-server' });
    } catch (err) {
      return sendJson(res, err.status || 500, { error: err.message });
    }
  }

  // Server-side protected Gemini proxy for Virtual Try-On image generation
  if (pathname === '/api/ai/tryon' && req.method === 'POST') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return sendJson(res, 503, { error: 'SERVER_AI_NOT_CONFIGURED' });
    }
    try {
      const { userPhotoBase64, garmentImages, instruction } = await readJsonBody(req, 20 * 1024 * 1024);
      const parts = [{ text: String(instruction || 'Create a realistic menswear virtual try-on preserving identity, body shape, garment colors and details.') }];
      if (userPhotoBase64) {
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: userPhotoBase64.replace(/^data:[^;]+;base64,/, ''),
          },
        });
      }
      for (const img of (garmentImages || []).slice(0, 6)) {
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: String(img).replace(/^data:[^;]+;base64,/, ''),
          },
        });
      }
      const data = await callGemini(apiKey, 'gemini-2.0-flash-exp-image-generation', {
        contents: [{ role: 'user', parts }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      });
      const imgPart = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      const textPart = data?.candidates?.[0]?.content?.parts?.find((p) => p.text);
      if (!imgPart) {
        return sendJson(res, 502, {
          error: textPart?.text || 'NO_IMAGE_RETURNED',
        });
      }
      return sendJson(res, 200, {
        imageDataUrl: `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`,
        note: textPart?.text || '',
        provider: 'gemini-server',
      });
    } catch (err) {
      return sendJson(res, err.status || 500, { error: err.message });
    }
  }

  // Server-side protected Gemini proxy for AI Studio flat-lay / floating product photography
  if (pathname === '/api/ai/studio' && req.method === 'POST') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return sendJson(res, 503, { error: 'SERVER_AI_NOT_CONFIGURED' });
    }
    try {
      const { imageBase64, instruction } = await readJsonBody(req, 15 * 1024 * 1024);
      if (!imageBase64) return sendJson(res, 400, { error: 'MISSING_IMAGE' });
      const data = await callGemini(apiKey, 'gemini-2.0-flash-exp-image-generation', {
        contents: [
          {
            role: 'user',
            parts: [
              { text: String(instruction || 'Recreate this single menswear garment isolated cleanly on a pure solid white studio background.') },
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: String(imageBase64).replace(/^data:[^;]+;base64,/, ''),
                },
              },
            ],
          },
        ],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      });
      const imgPart = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!imgPart) return sendJson(res, 502, { error: 'NO_IMAGE_RETURNED' });
      return sendJson(res, 200, {
        imageDataUrl: `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`,
        provider: 'gemini-server',
      });
    } catch (err) {
      return sendJson(res, err.status || 500, { error: err.message });
    }
  }

  // Static PWA serving
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' || path.basename(filePath) === 'sw.js' ? 'no-cache' : 'public, max-age=86400',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`Personal AI Stylist running at http://localhost:${PORT}`);
});
