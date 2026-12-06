import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase project metadata for token verification and caller-scoped Firestore REST checks
const firebaseConfigRaw = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8'),
) as { projectId: string; firestoreDatabaseId?: string };

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfigRaw.projectId });
const adminAuth = getAuth(adminApp);

const STUDIO_OWNER_EMAIL = (process.env.STUDIO_OWNER_EMAIL || 'djez302@gmail.com')
  .trim()
  .toLowerCase();
const STATIC_ALLOWED_EMAILS = new Set(
  (process.env.ALLOWED_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);
const FIRESTORE_DATABASE_ID =
  firebaseConfigRaw.firestoreDatabaseId || '(default)';

// Per-user sliding-window rate limiter (1 hour window) to protect owner Gemini quota
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const USER_RATE_LIMIT_MAX = Math.max(Number(process.env.MAX_AI_REQUESTS_PER_HOUR) || 60, 5);
const OWNER_RATE_LIMIT_MAX = 300;
const rateBucketMap = new Map<string, number[]>();

interface AuthorizedCaller {
  uid: string;
  email: string;
  role: 'owner' | 'allowed';
}

function checkRateLimit(uid: string, isOwner: boolean): boolean {
  const now = Date.now();
  const limit = isOwner ? OWNER_RATE_LIMIT_MAX : USER_RATE_LIMIT_MAX;
  const recent = (rateBucketMap.get(uid) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= limit) {
    rateBucketMap.set(uid, recent);
    return false;
  }
  recent.push(now);
  rateBucketMap.set(uid, recent);
  return true;
}

async function checkFirestoreAllowlistForCaller(
  emailLower: string,
  idToken: string,
): Promise<boolean> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfigRaw.projectId,
  )}/databases/${encodeURIComponent(
    FIRESTORE_DATABASE_ID,
  )}/documents/allowedUsers/${encodeURIComponent(emailLower)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) return false;
  const docData = (await res.json()) as {
    fields?: { active?: { booleanValue?: boolean } };
  };
  return docData?.fields?.active?.booleanValue === true;
}

async function resolveCallerAccess(req: Request): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  caller?: AuthorizedCaller;
}> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Silakan masuk dengan akun Google terlebih dahulu untuk memakai fitur AI.',
    };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: 'Token autentikasi Google tidak ditemukan.',
    };
  }

  let decoded: { uid: string; email?: string; email_verified?: boolean };
  try {
    decoded = await adminAuth.verifyIdToken(idToken);
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Sesi login Google tidak valid atau sudah berakhir. Silakan masuk ulang.',
    };
  }

  const emailLower = (decoded.email || '').trim().toLowerCase();
  if (!emailLower || decoded.email_verified !== true) {
    return {
      ok: false,
      status: 403,
      error: 'Akun Google Anda harus memiliki email terverifikasi.',
    };
  }

  if (emailLower === STUDIO_OWNER_EMAIL) {
    return {
      ok: true,
      status: 200,
      caller: { uid: decoded.uid, email: emailLower, role: 'owner' },
    };
  }

  if (STATIC_ALLOWED_EMAILS.has(emailLower)) {
    return {
      ok: true,
      status: 200,
      caller: { uid: decoded.uid, email: emailLower, role: 'allowed' },
    };
  }

  const allowedInFirestore = await checkFirestoreAllowlistForCaller(emailLower, idToken).catch(
    () => false,
  );
  if (allowedInFirestore) {
    return {
      ok: true,
      status: 200,
      caller: { uid: decoded.uid, email: emailLower, role: 'allowed' },
    };
  }

  return {
    ok: false,
    status: 403,
    error: `Akses AI dibatasi oleh pemilik aplikasi. Email ${emailLower} belum masuk daftar izin.`,
  };
}

async function requireAuthorizedUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const access = await resolveCallerAccess(req);
  if (!access.ok || !access.caller) {
    res.status(access.status).json({ error: access.error || 'Akses ditolak.' });
    return;
  }
  if (!checkRateLimit(access.caller.uid, access.caller.role === 'owner')) {
    res.status(429).json({
      error: 'Batas pemakaian AI per jam untuk akun Anda telah tercapai. Silakan coba lagi nanti.',
    });
    return;
  }
  (req as Request & { caller?: AuthorizedCaller }).caller = access.caller;
  next();
}

// Standard server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS (speechMetadata & speechConfig require v1beta)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const status = err?.status || err?.code;
      if (attempt < maxRetries && (status === 429 || status === 503 || status === 500)) {
        await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
        continue;
      }
      break;
    }
  }
  throw lastErr;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return {
      status: 403,
      message: 'API key Gemini tidak valid atau belum dikonfigurasi pada Settings > Secrets.',
    };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return {
      status: 429,
      message: 'Batas kuota API Gemini tercapai sementara. Silakan coba lagi beberapa saat lagi.',
    };
  }
  return { status: 500, message };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Check whether current signed-in Google user is authorized to use owner's Gemini AI endpoints
  app.get('/api/access/status', async (req: Request, res: Response) => {
    const access = await resolveCallerAccess(req);
    if (!access.ok || !access.caller) {
      res.json({
        authorized: false,
        isOwner: false,
        email: '',
        role: 'denied',
        reason: access.error || 'Akses dibatasi.',
      });
      return;
    }
    res.json({
      authorized: true,
      isOwner: access.caller.role === 'owner',
      email: access.caller.email,
      role: access.caller.role,
    });
  });

  // 1. Generate complete storytelling script, scenes, and YouTube SEO metadata
  app.post('/api/story/generate', requireAuthorizedUser, async (req: Request, res: Response) => {
    try {
      const {
        topic,
        language = 'Indonesian',
        visualStyle = 'Dokumenter Sejarah Sinematik',
        aspectRatio = '16:9',
        targetMinutes = 2,
        targetScenes,
        importedScript = '',
      } = req.body ?? {};

      if (!topic || typeof topic !== 'string' || topic.trim().length < 3) {
        res.status(400).json({ error: 'Topik cerita harus diisi minimal 3 karakter.' });
        return;
      }

      const minutes = Math.min(Math.max(Number(targetMinutes) || 2, 0.5), 15);
      const targetTotalSec = Math.round(minutes * 60);
      const isAutoScenes = targetScenes === 'auto' || !targetScenes;
      const fixedSceneCount = isAutoScenes
        ? null
        : Math.min(Math.max(Number(targetScenes) || 6, 3), 30);
      const totalWords = Math.round(minutes * 140);
      const isShorts = aspectRatio === '9:16';

      const recommendedAutoMin = Math.max(4, Math.min(26, Math.round(targetTotalSec / 9)));
      const recommendedAutoMax = Math.max(recommendedAutoMin + 2, Math.min(30, Math.round(targetTotalSec / 5.5)));

      const sceneInstruction = isAutoScenes
        ? `Break the story into rapid, non-monotonous visual scenes (aim for ${recommendedAutoMin} to ${recommendedAutoMax} scenes for this ${minutes}-minute / ${targetTotalSec}s ${isShorts ? '9:16 Shorts' : '16:9 documentary'}) so the viewer sees a fresh visual angle, action, or artifact every 5 to 9 seconds.`
        : `Structure the story into exactly ${fixedSceneCount} scenes.`;

      const pacingInstruction = isAutoScenes
        ? `Distribute roughly ${totalWords} total spoken words (~140 words/minute documentary pace) dynamically across those scenes (10-35 words per scene depending on dramatic beat) so each visual scene stays tightly synced to what is being narrated and the sum of all scene durationSec equals ~${targetTotalSec} seconds.`
        : `Write approximately ${Math.max(15, Math.min(260, Math.round(totalWords / fixedSceneCount!)))} spoken words per scene (~${totalWords} words total) and set each scene's durationSec proportionally so the sum across all ${fixedSceneCount} scenes equals ~${targetTotalSec} seconds.`;

      const prompt = importedScript
        ? `Adapt the following imported script into a YouTube ${isShorts ? 'Shorts (9:16)' : 'documentary (16:9)'} storytelling storyboard in ${language} with a total target duration of ${minutes} minute(s) (${targetTotalSec} seconds). ${sceneInstruction} Visual style: ${visualStyle}. Topic: ${topic}.\n\nImported Script:\n${String(importedScript).slice(0, 6000)}`
        : `Create an engaging, historically/mythologically rich YouTube ${isShorts ? 'Shorts (9:16)' : 'documentary (16:9)'} storytelling episode about: "${topic}".
Target video duration: ${minutes} minute(s) (${targetTotalSec} seconds total).
${sceneInstruction}
Language for narration, chapter titles, and YouTube SEO: ${language}.
Visual art direction style: ${visualStyle}.
Make the opening hook gripping in the first 5 seconds, build narrative tension through the middle acts with frequent visual scene shifts, and end with a memorable reflection suitable for monetized educational/storytelling YouTube channels.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are an award-winning YouTube documentary director and historical storyteller.
Always write original, human-sounding, deeply engaging narration strictly in the requested target language (${language}).
For each scene, select the most fitting presetAssetKey from: "nusantara", "greek", "egypt", "samurai", "cosmos", "ocean", "norse", "archive".
CRITICAL VISUAL & MOTION VARIETY REQUIREMENT (NEVER BE MONOTONOUS):
- Every single scene MUST have a completely different visualPrompt depicting the exact characters, setting, action, or historical artifact described in that scene's narrationText. Vary shot composition across consecutive scenes (wide vista, dramatic low-angle, interior court, symbolic close-up, storm/battle, ocean voyage, royal map/scroll, serene epilogue).
- Vary cameraMotion across consecutive scenes using: "zoom-in", "zoom-out", "pan-left", "pan-right", "drift-diagonal", "tilt-up", "pulse-beat" (never use the exact same cameraMotion on two consecutive scenes).
- Choose the story-appropriate atmosphereEffect for each scene from: "sunbeams", "embers", "mist", "stars", "rain", "snow", "light-leak", "none".
CRITICAL PACING & SCENE REQUIREMENT:
- ${sceneInstruction}
- ${pacingInstruction}
Return valid JSON matching the schema.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Compelling episode title in target language.' },
                seoTitle: { type: Type.STRING, description: 'High-CTR YouTube title under 90 chars.' },
                seoDescription: {
                  type: Type.STRING,
                  description: 'YouTube video description with summary, storytelling value, and call to action.',
                },
                seoTags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '8 to 12 relevant YouTube SEO tags.',
                },
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      chapterTitle: { type: Type.STRING },
                      narrationText: { type: Type.STRING },
                      visualPrompt: { type: Type.STRING },
                      cameraMotion: {
                        type: Type.STRING,
                        description:
                          'One of: zoom-in, zoom-out, pan-left, pan-right, drift-diagonal, tilt-up, pulse-beat, static',
                      },
                      atmosphereEffect: {
                        type: Type.STRING,
                        description:
                          'One of: sunbeams, embers, mist, stars, rain, snow, light-leak, none',
                      },
                      durationSec: { type: Type.NUMBER },
                      presetAssetKey: {
                        type: Type.STRING,
                        description:
                          'One of: nusantara, greek, egypt, samurai, cosmos, ocean, norse, archive',
                      },
                    },
                    required: [
                      'chapterTitle',
                      'narrationText',
                      'visualPrompt',
                      'cameraMotion',
                      'atmosphereEffect',
                      'durationSec',
                      'presetAssetKey',
                    ],
                  },
                },
              },
              required: ['title', 'seoTitle', 'seoDescription', 'seoTags', 'scenes'],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      if (Array.isArray(parsed?.scenes)) {
        const motions = [
          'zoom-in',
          'pan-right',
          'tilt-up',
          'zoom-out',
          'pan-left',
          'drift-diagonal',
          'pulse-beat',
        ];
        const atmospheres = ['sunbeams', 'mist', 'embers', 'stars', 'rain', 'light-leak', 'snow'];
        const allowedPresets = ['nusantara', 'greek', 'egypt', 'samurai', 'cosmos', 'ocean', 'norse', 'archive'];
        parsed.scenes = parsed.scenes.map((sc: any, idx: number) => {
          const prevMotion = idx > 0 ? parsed.scenes[idx - 1].cameraMotion : null;
          let motion = motions.includes(sc.cameraMotion) ? sc.cameraMotion : motions[idx % motions.length];
          if (motion === prevMotion) {
            motion = motions[(motions.indexOf(motion) + 1 + idx) % motions.length];
          }
          sc.cameraMotion = motion;
          sc.atmosphereEffect = [
            'sunbeams',
            'embers',
            'mist',
            'stars',
            'rain',
            'snow',
            'light-leak',
            'none',
          ].includes(sc.atmosphereEffect)
            ? sc.atmosphereEffect
            : atmospheres[idx % atmospheres.length];
          sc.presetAssetKey = allowedPresets.includes(sc.presetAssetKey)
            ? sc.presetAssetKey
            : allowedPresets[idx % allowedPresets.length];
          return sc;
        });
      }
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Generate bespoke layered cinematic SVG artwork per scene (standard-tier Gemini 4 Hydrogen)
  app.post('/api/scene/svg', requireAuthorizedUser, async (req: Request, res: Response) => {
    try {
      const {
        visualPrompt,
        visualStyle,
        aspectRatio = '16:9',
        chapterTitle = '',
        narrationText = '',
        sceneIndex = 0,
        totalScenes = 1,
        atmosphereEffect = 'sunbeams',
      } = req.body ?? {};
      if (!visualPrompt || typeof visualPrompt !== 'string') {
        res.status(400).json({ error: 'Prompt visual adegan wajib diisi.' });
        return;
      }

      const width = aspectRatio === '9:16' ? 1080 : 1920;
      const height = aspectRatio === '9:16' ? 1920 : 1080;
      const framingHints = [
        'wide establishing panoramic vista with deep layered mountains, architecture, or horizon',
        'dramatic low-angle silhouette framing towering monuments, statues, or armored figures',
        'symbolic mid-shot focusing on key historical artifacts, parchment scrolls, weapons, or ships in motion',
        'atmospheric aerial cliffside or sea-level perspective with sweeping dramatic clouds and waves',
        'dynamic backlit confrontation or turning-point silhouette illuminated by firelight or lightning',
        'candlelit royal interior court or grand ancient library with arched pillars and volumetric sunbeams',
        'high-contrast split-lighting mystery framing an ancient gateway, portal, or celestial observatory',
        'serene reflective dawn or twilight epilogue overlooking ruins, calm water, or starry cosmos',
      ];
      const framing = framingHints[Number(sceneIndex) % framingHints.length];

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Create a unique, museum-grade layered cinematic SVG illustration for Scene ${Number(sceneIndex) + 1} of ${totalScenes}.
Chapter title: ${chapterTitle}
Story narration for this exact moment: ${String(narrationText).slice(0, 420)}
Specific visual subject: ${visualPrompt}
Required composition framing (must look visually distinct from neighboring scenes): ${framing}
Mood & color atmosphere: ${atmosphereEffect}
Art direction style: ${visualStyle}
Canvas viewBox: "0 0 ${width} ${height}".`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are a master vector illustrator for historical, mythological & documentary YouTube films.
Return JSON with a single "svgMarkup" string containing a complete, self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">...</svg>.
Visual craft rules:
- Directly depict the exact subject, characters, objects, and setting described in this scene's narration and visualPrompt.
- Strictly match the requested Art Direction Style (${visualStyle}) in color palette, contrast, and mood (e.g., Noir monochrome/silver-amber, Cyberpunk neon cyan/magenta, Nordic frost teal/emerald, Renaissance warm chiaroscuro gold/umber, Comic/Graphic novel sharp angular shadows).
- Build rich depth with 4 distinct planes: sky/atmosphere <linearGradient>/<radialGradient>, distant silhouettes, detailed mid-ground focal subject (temples, galleons, warriors, scrolls, thrones, astrolabes, nebulae), and dramatic foreground framing elements + subtle <filter> glow.
- Do NOT include <script>, <foreignObject>, external image hrefs, or text overlays inside the SVG.
- Keep total svgMarkup under 18,000 characters.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                svgMarkup: { type: Type.STRING },
              },
              required: ['svgMarkup'],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      if (!parsed?.svgMarkup || !String(parsed.svgMarkup).includes('<svg')) {
        res.status(502).json({ error: 'Model tidak menghasilkan markup SVG yang valid.' });
        return;
      }

      res.json({ svgMarkup: String(parsed.svgMarkup) });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Rewrite or translate a single scene narration
  app.post('/api/scene/rewrite', requireAuthorizedUser, async (req: Request, res: Response) => {
    try {
      const { narrationText, language = 'Indonesian', tone = 'Dokumenter Epik' } = req.body ?? {};
      if (!narrationText || typeof narrationText !== 'string') {
        res.status(400).json({ error: 'Teks narasi tidak boleh kosong.' });
        return;
      }

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Rewrite and polish the following storytelling narration into ${language} with a "${tone}" documentary voiceover tone. Keep it vivid, natural to read aloud, and around the same length.\n\nOriginal:\n${narrationText}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                narrationText: { type: Type.STRING },
              },
              required: ['narrationText'],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Generate WAV narration audio via Gemini 3.8 TTS (v1beta)
  app.post('/api/scene/tts', requireAuthorizedUser, async (req: Request, res: Response) => {
    try {
      const {
        text,
        voiceName = 'Charon',
        voiceStyle = 'Deep, calm, authoritative documentary storyteller',
      } = req.body ?? {};

      if (!text || typeof text !== 'string' || text.trim().length < 2) {
        res.status(400).json({ error: 'Teks narasi suara tidak boleh kosong.' });
        return;
      }

      const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const safeVoice = allowedVoices.includes(voiceName) ? voiceName : 'Charon';

      const response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.trim(),
                  speechMetadata: {
                    style: String(voiceStyle || 'Clear cinematic documentary narrator'),
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: safeVoice },
              },
            },
          },
        }),
      );

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const audioPart = parts.find((p) => p.inlineData?.data);
      const base64Audio = audioPart?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: 'Audio TTS tidak dikembalikan oleh Gemini.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: audioPart?.inlineData?.mimeType ?? 'audio/wav',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Proxy YouTube channel avatar safely (strict YouTube CDN allowlist) for Canvas watermark sync
  app.get('/api/youtube/avatar', requireAuthorizedUser, async (req: Request, res: Response) => {
    try {
      const rawUrl = String(req.query.url || '').trim();
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: 'URL logo YouTube tidak valid.' });
        return;
      }

      const allowedHosts = ['yt3.ggpht.com', 'yt3.googleusercontent.com'];
      if (parsedUrl.protocol !== 'https:' || !allowedHosts.includes(parsedUrl.hostname)) {
        res.status(403).json({ error: 'Hanya URL resmi avatar channel YouTube yang diizinkan.' });
        return;
      }

      const imgRes = await fetch(parsedUrl.toString());
      if (!imgRes.ok) {
        res.status(502).json({ error: 'Gagal mengunduh gambar logo channel YouTube.' });
        return;
      }

      const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(400).json({ error: 'Respons bukan file gambar valid.' });
        return;
      }

      const arrayBuf = await imgRes.arrayBuffer();
      const base64 = Buffer.from(arrayBuf).toString('base64');
      res.json({ dataUrl: `data:${contentType};base64,${base64}` });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menyinkronkan logo YouTube.',
      });
    }
  });

  // 6. Lookup public YouTube channel logo & title by @handle or URL (SSRF-allowlisted, no OAuth required)
  app.post('/api/youtube/lookup', requireAuthorizedUser, async (req: Request, res: Response) => {
    try {
      const rawInput = String(req.body?.channelInput || '').trim();
      if (!rawInput) {
        res.status(400).json({ error: 'Masukkan @handle atau tautan channel YouTube Anda.' });
        return;
      }

      let targetUrl: URL;
      if (rawInput.startsWith('@')) {
        if (!/^@[a-zA-Z0-9._-]{2,60}$/.test(rawInput)) {
          res.status(400).json({ error: 'Format @handle YouTube tidak valid.' });
          return;
        }
        targetUrl = new URL(`https://www.youtube.com/${rawInput}`);
      } else {
        let parsed: URL;
        try {
          parsed = new URL(rawInput.startsWith('http') ? rawInput : `https://${rawInput}`);
        } catch {
          res.status(400).json({ error: 'Format tautan channel YouTube tidak valid.' });
          return;
        }
        const allowedPageHosts = ['www.youtube.com', 'youtube.com', 'm.youtube.com'];
        if (parsed.protocol !== 'https:' || !allowedPageHosts.includes(parsed.hostname)) {
          res.status(403).json({ error: 'Hanya tautan resmi youtube.com yang diperbolehkan.' });
          return;
        }
        if (
          !/^\/(@[a-zA-Z0-9._-]+|channel\/UC[a-zA-Z0-9_-]+|c\/[a-zA-Z0-9._-]+|user\/[a-zA-Z0-9._-]+)\/?$/.test(
            parsed.pathname,
          )
        ) {
          res.status(400).json({
            error: 'Gunakan tautan halaman channel YouTube (contoh: https://www.youtube.com/@namachannel).',
          });
          return;
        }
        targetUrl = new URL(`https://www.youtube.com${parsed.pathname}`);
      }

      const pageRes = await fetch(targetUrl.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KisahStudio/1.0)',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (!pageRes.ok) {
        res.status(404).json({ error: 'Channel YouTube tidak ditemukan atau bersifat privat.' });
        return;
      }

      const finalUrl = new URL(pageRes.url);
      if (!['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(finalUrl.hostname)) {
        res.status(403).json({ error: 'Pengalihan halaman di luar youtube.com ditolak.' });
        return;
      }

      const html = await pageRes.text();
      const decodeHtml = (s: string) =>
        s
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>');

      const ogTitleMatch =
        html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) ||
        html.match(/<meta\s+name="title"\s+content="([^"]+)"/i);
      const ogImageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
      const vanityMatch = html.match(/"vanityChannelUrl":"https?:\/\/www\.youtube\.com\/(@[^"]+)"/i);

      const channelTitle = decodeHtml((ogTitleMatch?.[1] || '').trim()) || rawInput;
      const imageUrlRaw = decodeHtml((ogImageMatch?.[1] || '').trim());
      const handle =
        vanityMatch?.[1] ||
        (rawInput.startsWith('@') ? rawInput : finalUrl.pathname.startsWith('/@') ? finalUrl.pathname.slice(1) : channelTitle);

      if (!imageUrlRaw) {
        res.status(404).json({ error: 'Logo avatar channel YouTube tidak ditemukan pada halaman tersebut.' });
        return;
      }

      let avatarUrl: URL;
      try {
        avatarUrl = new URL(imageUrlRaw);
      } catch {
        res.status(502).json({ error: 'URL avatar channel YouTube tidak valid.' });
        return;
      }

      const allowedCdnHosts = ['yt3.ggpht.com', 'yt3.googleusercontent.com'];
      if (avatarUrl.protocol !== 'https:' || !allowedCdnHosts.includes(avatarUrl.hostname)) {
        res.status(403).json({ error: 'Host gambar avatar berada di luar CDN resmi YouTube.' });
        return;
      }

      const imgRes = await fetch(avatarUrl.toString());
      if (!imgRes.ok) {
        res.status(502).json({ error: 'Gagal mengunduh gambar logo channel YouTube.' });
        return;
      }
      const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(400).json({ error: 'Respons logo bukan file gambar valid.' });
        return;
      }

      const arrayBuf = await imgRes.arrayBuffer();
      const base64 = Buffer.from(arrayBuf).toString('base64');
      res.json({
        title: channelTitle,
        handle,
        dataUrl: `data:${contentType};base64,${base64}`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal mengambil data channel YouTube.',
      });
    }
  });

  // Vite dev middleware vs production static serve
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KisahStudio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
