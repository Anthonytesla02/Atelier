import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MODEL_NAME = 'gemini-helium';

const app = express();
app.set('trust proxy', 1);

// Simple in-memory IP rate limiter for AI routes (keeps budget predictable)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function aiRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const key = req.ip || 'local';
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMin = 24;
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    next();
    return;
  }
  if (entry.count >= maxPerMin) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }
  entry.count += 1;
  next();
}

// Small TTL cache for identical prompt interpretations
const promptCache = new Map<string, { data: unknown; expiresAt: number }>();
function getCached<T>(key: string): T | null {
  const hit = promptCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    promptCache.delete(key);
    return null;
  }
  return hit.data as T;
}
function setCached(key: string, data: unknown, ttlMs = 10 * 60_000) {
  if (promptCache.size > 150) {
    const firstKey = promptCache.keys().next().value;
    if (firstKey) promptCache.delete(firstKey);
  }
  promptCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

// Strict input schemas
const WardrobeSummaryItemSchema = z.object({
  id: z.string().max(128),
  name: z.string().max(100),
  category: z.string().max(32),
  primaryColor: z.string().max(40),
});

const InterpretPromptBodySchema = z.object({
  prompt: z.string().min(1).max(600),
  wardrobe: z.array(WardrobeSummaryItemSchema).max(120).default([]),
});

const RefinePromptBodySchema = z.object({
  refinement: z.string().min(1).max(400),
  currentRequest: z.record(z.string(), z.unknown()),
  wardrobe: z.array(WardrobeSummaryItemSchema).max(120).default([]),
});

const ClassifyGarmentBodySchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(32).max(8_000_000),
});

const ExplainOutfitBodySchema = z.object({
  occasion: z.string().max(40),
  styleSummary: z.string().max(160),
  score: z.number().min(0).max(100),
  harmonyKind: z.string().max(40),
  items: z.array(
    z.object({
      name: z.string().max(100),
      category: z.string().max(32),
      primaryColor: z.string().max(40),
      formality: z.number().min(1).max(5),
      fit: z.string().max(32),
      fabric: z.string().max(32).optional(),
    })
  ).min(1).max(10),
  breakdown: z.record(z.string(), z.number()),
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

app.post('/api/ai/interpret-prompt', express.json({ limit: '100kb' }), aiRateLimit, async (req, res) => {
  const parsed = InterpretPromptBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid prompt request payload.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'AI prompt assistant is not configured on this server.' });
    return;
  }

  const cacheKey = `interpret:${parsed.data.prompt.toLowerCase().trim()}:${parsed.data.wardrobe.length}`;
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json({ constraints: cached, cached: true });
    return;
  }

  try {
    const wardrobeList = parsed.data.wardrobe
      .slice(0, 80)
      .map((w) => `- ${w.id}: ${w.name} (${w.primaryColor} ${w.category})`)
      .join('\n');

    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        generation_config: { thinking_level: 'minimal' },
        system_instruction:
          'You convert natural-language outfit requests into structured JSON constraints for a deterministic fashion matching engine. Never invent clothing IDs—only use IDs from the provided closet list. If an attribute is unspecified, omit it or use null.',
        input: `User request: "${parsed.data.prompt}"\n\nAvailable wardrobe items:\n${wardrobeList || '(empty)'}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            occasion: {
              type: 'string',
              enum: [
                'casual', 'smart_casual', 'work', 'school', 'date_night', 'dinner',
                'party', 'wedding', 'church', 'travel', 'vacation', 'beach', 'gym',
                'formal_event', 'everyday',
              ],
            },
            dressCode: {
              type: 'string',
              enum: [
                'very_casual', 'casual', 'smart_casual', 'business_casual',
                'business', 'semi_formal', 'formal', 'activewear', 'resort',
              ],
            },
            formalityRange: {
              type: 'array',
              items: { type: 'integer' },
            },
            styleTags: {
              type: 'array',
              items: { type: 'string' },
            },
            preferredPalette: {
              type: 'array',
              items: {
                type: 'string',
                enum: [
                  'neutral', 'dark_neutrals', 'light_neutrals', 'earth_tones',
                  'monochrome', 'cool', 'warm', 'muted', 'high_contrast', 'pastel', 'accent',
                ],
              },
            },
            preferredColors: { type: 'array', items: { type: 'string' } },
            excludedColors: { type: 'array', items: { type: 'string' } },
            requiredItemIds: { type: 'array', items: { type: 'string' } },
            excludedItemIds: { type: 'array', items: { type: 'string' } },
            weather: {
              type: 'string',
              enum: ['hot', 'warm', 'mild', 'cool', 'cold', 'rainy', 'windy', 'sunny', 'humid'],
            },
            fitPreferences: { type: 'array', items: { type: 'string' } },
            useOnlyCloset: { type: 'boolean' },
          },
          required: ['occasion'],
        },
      },
      }),
      6500,
      'interpret-prompt'
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response from AI interpreter.' });
      return;
    }
    const json = JSON.parse(text) as Record<string, unknown>;
    setCached(cacheKey, json);
    res.json({ constraints: json, cached: false });
  } catch (err) {
    console.error('interpret-prompt error:', err instanceof Error ? err.message : String(err));
    res.status(502).json({ error: 'Unable to interpret prompt right now. Falling back to local rules.' });
  }
});

app.post('/api/ai/refine-prompt', express.json({ limit: '100kb' }), aiRateLimit, async (req, res) => {
  const parsed = RefinePromptBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid refinement payload.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'AI assistant is not configured on this server.' });
    return;
  }

  try {
    const wardrobeList = parsed.data.wardrobe
      .slice(0, 80)
      .map((w) => `- ${w.id}: ${w.name} (${w.primaryColor} ${w.category})`)
      .join('\n');

    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        generation_config: { thinking_level: 'minimal' },
        system_instruction:
          'Update the existing outfit search JSON constraints based on the user refinement message. Keep unchanged fields intact. Only use item IDs from the closet list.',
        input: `Current constraints: ${JSON.stringify(parsed.data.currentRequest)}\nRefinement: "${parsed.data.refinement}"\nCloset:\n${wardrobeList}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            occasion: { type: 'string' },
            dressCode: { type: 'string' },
            formalityRange: { type: 'array', items: { type: 'integer' } },
            styleTags: { type: 'array', items: { type: 'string' } },
            preferredPalette: { type: 'array', items: { type: 'string' } },
            preferredColors: { type: 'array', items: { type: 'string' } },
            excludedColors: { type: 'array', items: { type: 'string' } },
            requiredItemIds: { type: 'array', items: { type: 'string' } },
            excludedItemIds: { type: 'array', items: { type: 'string' } },
            weather: { type: 'string' },
            fitPreferences: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      }),
      6500,
      'refine-prompt'
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty AI response.' });
      return;
    }
    res.json({ constraints: JSON.parse(text) });
  } catch (err) {
    console.error('refine-prompt error:', err instanceof Error ? err.message : String(err));
    res.status(502).json({ error: 'Refinement request failed.' });
  }
});

app.post('/api/ai/classify-garment', express.json({ limit: '9mb' }), aiRateLimit, async (req, res) => {
  const parsed = ClassifyGarmentBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP garment photo under 6 MB.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'Image analysis is not configured on this server. You can fill in the item details manually.' });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction:
        'You are a careful garment cataloguing assistant. Inspect the photo and return structured attributes with honest confidence scores from 0 to 1. If fabric or texture is unclear, mark confidence low and say "unknown".',
      input: [
        {
          type: 'image',
          mime_type: parsed.data.mimeType,
          data: parsed.data.base64Data,
        },
        {
          type: 'text',
          text: 'Identify the main clothing item in this photo. Return clean concise JSON.',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            category: {
              type: 'string',
              enum: [
                'tops', 'shirts', 't_shirts', 'knitwear', 'jackets', 'coats',
                'trousers', 'jeans', 'shorts', 'skirts', 'dresses', 'jumpsuits',
                'shoes', 'sneakers', 'boots', 'sandals', 'bags', 'belts',
                'watches', 'jewellery', 'accessories', 'other',
              ],
            },
            subcategory: { type: 'string' },
            primaryColor: { type: 'string' },
            primaryHex: { type: 'string' },
            secondaryColors: { type: 'array', items: { type: 'string' } },
            pattern: {
              type: 'string',
              enum: ['solid', 'striped', 'checked', 'floral', 'geometric', 'abstract', 'animal_print', 'camouflage', 'textured', 'other'],
            },
            fabric: { type: 'string' },
            texture: { type: 'string' },
            fit: {
              type: 'string',
              enum: ['slim', 'fitted', 'regular', 'relaxed', 'oversized', 'tailored', 'flowing'],
            },
            formality: { type: 'integer' },
            styleTags: { type: 'array', items: { type: 'string' } },
            occasions: { type: 'array', items: { type: 'string' } },
            confidence: {
              type: 'object',
              properties: {
                overall: { type: 'number' },
                category: { type: 'number' },
                color: { type: 'number' },
                fabric: { type: 'number' },
              },
              required: ['overall', 'category', 'color', 'fabric'],
            },
          },
          required: ['name', 'category', 'primaryColor', 'primaryHex', 'pattern', 'fit', 'formality', 'confidence'],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Unable to read garment details from photo.' });
      return;
    }
    res.json({ classification: JSON.parse(text) });
  } catch (err) {
    console.error('classify-garment error:', err instanceof Error ? err.message : String(err));
    res.status(502).json({ error: 'Photo analysis failed. Please fill in attributes manually.' });
  }
});

app.post('/api/ai/explain-outfit', express.json({ limit: '60kb' }), aiRateLimit, async (req, res) => {
  const parsed = ExplainOutfitBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid outfit explanation request.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'AI phrasing unavailable.' });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction:
        'Write a crisp, editorial 1-2 sentence explanation of why this outfit works. Mention only garments, colours, textures, and scores provided. Do not invent items or exaggerate.',
      input: JSON.stringify(parsed.data),
      generation_config: { thinking_level: 'minimal' },
    });
    const explanation = interaction.output_text?.trim();
    if (!explanation) {
      res.status(502).json({ error: 'Empty explanation.' });
      return;
    }
    res.json({ explanation });
  } catch (err) {
    console.error('explain-outfit error:', err instanceof Error ? err.message : String(err));
    res.status(502).json({ error: 'Explanation unavailable.' });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
