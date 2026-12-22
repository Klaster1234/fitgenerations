import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/weather', () => ({ getWeather: async () => null }));
vi.mock('../client', () => ({ AI_MODEL: 'test-model', isAiConfigured: () => true }));
const generatePlan = vi.hoisted(() => vi.fn(async () => { throw new Error('offline'); }));
vi.mock('../plan-generator', () => ({ generatePlan }));
const refinePlanWithPreferences = vi.hoisted(() =>
  vi.fn(async ({ baseline }: { baseline: unknown }) => baseline),
);
vi.mock('../preferred-composition', () => ({ refinePlanWithPreferences }));

import { ensureTodayPlan } from '../plan-service';

const exercises = ['warmup', 'football_drill', 'football_game', 'mobility', 'cooldown'].map(
  (category) => ({
    slug: category, category, difficulty: 'low', name: { en: category },
    duration_minutes: 5, equipment: [], min_age: 6, max_age: 99,
  }),
);

function fakeDb(ai_consent: boolean | null, age: number | null = 40) {
  const profile = { age, interests: ['football'], training_preferences: 'sore knee', ai_consent };
  return {
    from: (table: string) => {
      const query: Record<string, unknown> = {
        eq: () => query,
        maybeSingle: async () => ({ data: null }),
        single: async () => ({ data: table === 'profiles' ? profile : {}, error: null }),
        upsert: () => query,
        then: (done: (r: unknown) => void) => done({ data: exercises, error: null }),
      };
      query.select = () => query;
      return query;
    },
  } as unknown as SupabaseClient;
}

describe('AI consent', () => {
  afterEach(() => vi.clearAllMocks());

  it.each([null, false])('sends nothing to the AI provider when consent is %s', async (consent) => {
    const result = await ensureTodayPlan(fakeDb(consent), 'u1');
    expect(result).toMatchObject({ ok: true, source: 'baseline' });
    expect(generatePlan).not.toHaveBeenCalled();
    expect(refinePlanWithPreferences).not.toHaveBeenCalled();
  });

  it.each([8, 15, null])('sends nothing at age %s, even with consent', async (age) => {
    const result = await ensureTodayPlan(fakeDb(true, age), 'u1');
    expect(result).toMatchObject({ ok: true, source: 'baseline' });
    expect(generatePlan).not.toHaveBeenCalled();
    expect(refinePlanWithPreferences).not.toHaveBeenCalled();
  });

  it.each([16, 40])('uses the AI provider after consent at age %s', async (age) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await ensureTodayPlan(fakeDb(true, age), 'u1');
    expect(generatePlan).toHaveBeenCalledOnce();
    expect(refinePlanWithPreferences).toHaveBeenCalledOnce();
  });
});
