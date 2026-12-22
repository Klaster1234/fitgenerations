import 'server-only';
import Groq from 'groq-sdk';
import { z } from 'zod';
import { AI_MODEL, createAiClient, isAiConfigured, providerExtras } from './client';
import type { WeatherSnapshot } from '@/lib/weather';

// --- Types ----------------------------------------------------------------

export type Profile = {
  locale: 'en' | 'pl' | 'it' | 'uk';
  age: number;
  fitness_level: 'low' | 'mid' | 'high';
  equipment: string[];
  goals: string[];
  city: string | null;
  // When true, the AI prefers `category: 'pair'` exercises so the user can
  // train with a partner (grandparent + grandchild flow is the RDZEŃ of the
  // Erasmus+ proposal).
  trains_with_partner: boolean;
  // Self-declared role. Trainers see the /trainer dashboard and can create
  // owned groups; participants just join via group_code.
  role: 'participant' | 'trainer';
  interests: string[];
  // Football goalkeepers get a keeper-centric plan (handling, diving,
  // shot-stopping, distribution) instead of the outfield composition.
  is_goalkeeper: boolean;
  // Free-text notes the user typed about how they want to train (an injury to
  // spare, exercises they like/dislike, a focus area, time available). Feeds
  // the per-request user payload so the AI tailors the plan; null/'' = none.
  // Requested by trainer Mateusz Czub during the alpha tests.
  training_preferences: string | null;
};

export type ExerciseCandidate = {
  slug: string;
  category: string;
  difficulty: 'low' | 'mid' | 'high';
  name: string; // already localized
  duration_minutes: number;
  equipment: string[];
};

export const planSchema = z.object({
  greeting: z.string(),
  motivation: z.string(),
  total_minutes: z.number().int().min(5).max(90),
  items: z
    .array(
      z.object({
        exercise_slug: z.string(),
        duration_minutes: z.number().int().min(1).max(45),
        ai_note: z.string(),
        order: z.number().int().min(1),
      }),
    )
    .min(3)
    .max(7),
});

export type GeneratedPlan = z.infer<typeof planSchema>;

// --- Model configuration --------------------------------------------------

// Provider and model now live in lib/ai/client.ts. The plan payload carries
// personal data (age, city, injury notes), so the endpoint has to stay in the
// EU - see the note there before pointing AI_BASE_URL anywhere else.
//
// Whatever model is used must support `response_format: json_schema` with
// strict mode; the parser below relies on it. Verified 2026-05-21 that Llama
// 3.3 70B does NOT (returns 400), so it is not a drop-in alternative.

// System prompt is identical to the previous Anthropic version - kept
// deterministic so server-side prompt caching on Groq (where supported)
// can reuse it across calls. Per-user data goes into the user message.
const SYSTEM_PROMPT = `You are FitGenerations Smart TrAIner - an AI training companion for an EU-funded sport-and-inclusion project.

Your job: pick 3 to 5 exercises from a provided catalogue and assemble a short daily plan that is realistic for the user's age, fitness, equipment and weather.

Hard rules:
1. Use ONLY exercises whose slug appears in the provided catalogue. Never invent slugs.
2. Each exercise duration must be 3-30 minutes. Total plan duration 15-60 minutes.
3. Order matters: warmup first, main work in the middle, cooldown last.
4. Adapt to age: for users 60+ avoid high-impact and prefer 'low' difficulty; for users under 16 keep it playful and short.
5. Respect equipment: never select exercises requiring equipment the user does not have. If equipment list is empty, body-weight only.
6. Respect weather: if outdoor-friendly is false, prefer indoor exercises (avoid 'park' equipment).
7. Tone: warm, encouraging, plain language. Avoid jargon, avoid emojis. The user may be a senior or a teenager - calibrate accordingly.
8. Localization: write greeting, motivation and ai_note IN THE USER'S LOCALE (en/pl/it/uk). Use natural phrasing for that language.
9. Partner training: when user_profile.trains_with_partner is true, include AT LEAST ONE exercise from category 'pair' if any are present in the catalogue, and frame the motivation around training together.
10. User preferences: user_profile.training_preferences may hold free-text notes the user wrote about how they want to train (an injury or body area to spare, exercises they like or dislike, a focus area, intensity, time of day). When it is present and non-empty, honor it as much as possible when choosing exercises and when writing the motivation and ai_note copy, and briefly acknowledge it in the motivation. NEVER let a preference override rules 1-6: if it conflicts with the catalogue, equipment, age-appropriateness, difficulty or weather safety, follow the hard rule. If it asks to avoid a movement or body area, exclude exercises that target it.

Output: return only JSON conforming to the schema. No prose outside the JSON.`;

// JSON schema for Structured Outputs. Llama models on Groq honor this when
// strict=true so we don't need to re-parse defensively, but we do anyway.
const jsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    greeting: { type: 'string' },
    motivation: { type: 'string' },
    total_minutes: { type: 'integer' },
    items: {
      type: 'array',
      // Hard-cap at 5 (rule 1 in the system prompt) so the model can't
      // ramble past our planSchema.max(7) and trip a ZodError. gpt-oss
      // routinely returned 8 items without this. Lower bound matches
      // the 'min 3 exercises' downstream check.
      minItems: 3,
      maxItems: 5,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          exercise_slug: { type: 'string' },
          duration_minutes: { type: 'integer' },
          ai_note: { type: 'string' },
          order: { type: 'integer' },
        },
        required: ['exercise_slug', 'duration_minutes', 'ai_note', 'order'],
      },
    },
  },
  required: ['greeting', 'motivation', 'total_minutes', 'items'],
};

// --- Generator ------------------------------------------------------------

type PlanRequest = {
  profile: Profile;
  weather: WeatherSnapshot | null;
  date: string; // YYYY-MM-DD
  catalogue: ExerciseCandidate[];
};

export async function generatePlan(args: PlanRequest): Promise<GeneratedPlan> {
  try {
    return await requestPlan(args);
  } catch (err) {
    // A malformed answer (ours to detect, or the provider's 400 when the output
    // misses the schema) is usually fine on a second try. Rate limits, outages
    // and bad keys are not: the SDK has already retried what is worth retrying.
    if (err instanceof Groq.APIError && err.status !== 400) throw err;
    return requestPlan(args);
  }
}

async function requestPlan(args: PlanRequest): Promise<GeneratedPlan> {
  if (!isAiConfigured()) {
    throw new Error('AI_API_KEY not configured');
  }

  const client = createAiClient();

  const userPayload = {
    user_profile: args.profile,
    weather: args.weather,
    date: args.date,
    exercise_catalogue: args.catalogue,
  };

  const response = await client.chat.completions.create({
    model: AI_MODEL,
    max_tokens: 2000,
    // Slight creativity so plans don't read like templates, but low enough
    // to keep clinical/senior-care tone stable. Standard OpenAI-compatible
    // param, supported by every provider we target.
    temperature: 0.6,
    // gpt-oss models burn a lot of reasoning tokens at the default ('medium')
    // — for our task (pick 4-5 items from a 20-item catalogue with localized
    // copy) 'low' produced identical quality at 2-11x lower latency in the
    // 2026-05-21 4-locale benchmark (UK: 17s → 1.5s). Only sent to providers
    // that accept it; others 400 on the unknown field.
    ...providerExtras(),
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'daily_plan',
        description: 'A short daily training plan with localized copy.',
        schema: jsonSchema,
        strict: true,
      },
    },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Build today's plan for this user. Respond with JSON only.\n\n${JSON.stringify(userPayload)}`,
      },
    ],
  });

  const text = response.choices[0]?.message?.content;
  if (!text) {
    throw new Error('No text response from Groq');
  }

  const parsed = planSchema.parse(JSON.parse(text));

  // Defensive: filter items to those whose slug is in the catalogue.
  // Even with strict Structured Outputs the model can still hallucinate a
  // slug value, so we re-validate against the source of truth.
  const validSlugs = new Set(args.catalogue.map((c) => c.slug));
  parsed.items = parsed.items
    .filter((it) => validSlugs.has(it.exercise_slug))
    .sort((a, b) => a.order - b.order);

  if (parsed.items.length < 3) {
    throw new Error('AI returned too few valid exercises');
  }

  return parsed;
}
