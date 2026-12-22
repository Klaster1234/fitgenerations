// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/weather', () => ({ getWeather: async () => null }));

import { ensureTodayPlan } from '../plan-service';

const exercises = ['a', 'b', 'c', 'd'].map((slug) => ({
  slug, category: 'mobility', difficulty: 'low', name: { en: slug },
  duration_minutes: 5, equipment: [], min_age: 6, max_age: 99,
}));
const good = JSON.stringify({
  greeting: 'Hi', motivation: 'Go', total_minutes: 15,
  items: ['a', 'b', 'c'].map((exercise_slug, i) => ({ exercise_slug, duration_minutes: 5, ai_note: '', order: i + 1 })),
});
const answer = (content: string) => Response.json({ choices: [{ message: { content } }] });
const refusal = (status: number, headers = {}) => Response.json({ error: { message: 'no' } }, { status, headers });

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const failedPlan = (updated_at: string) => ({ user_id: 'u1', plan_date: '2026-12-22', locale: 'en', ai_model: 'baseline-template', updated_at });

function fakeDb({ plan = null as object | null, done = [] as object[], ai_consent = true } = {}) {
  return {
    from: (table: string) => {
      const query: Record<string, unknown> = {
        eq: () => query,
        limit: async () => ({ data: done }),
        maybeSingle: async () => ({ data: plan }),
        single: async () => ({ data: table === 'profiles' ? { age: 40, ai_consent } : {}, error: null }),
        upsert: () => query,
        then: (resolve: (r: unknown) => void) => resolve({ data: exercises, error: null }),
      };
      query.select = () => query;
      return query;
    },
  } as unknown as SupabaseClient;
}

const fetchMock = vi.fn<typeof fetch>();
const source = async (db = fakeDb()) => {
  const result = await ensureTodayPlan(db, 'u1');
  return result.ok && (result.cached ? 'cached' : result.source);
};

describe('AI plan retries', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('GROQ_API_KEY', 'test');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each([
    ['malformed answer', () => answer('{"greeting":')],
    ['provider rejects the output', () => refusal(400)],
    ['short rate limit', () => refusal(429, { 'retry-after': '0.01' })],
  ])('asks again after: %s', async (_name, first) => {
    fetchMock.mockResolvedValueOnce(first()).mockResolvedValueOnce(answer(good));
    expect(await source()).toBe('ai');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not wait for a long rate limit', async () => {
    fetchMock.mockResolvedValue(refusal(429, { 'retry-after': '900' }));
    expect(await source()).toBe('baseline');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('replaces the template plan once the AI is back', async () => {
    fetchMock.mockResolvedValue(answer(good));
    expect(await source(fakeDb({ plan: failedPlan(minutesAgo(5)) }))).toBe('ai');
  });

  it.each([
    ['right after the failure', { plan: failedPlan(minutesAgo(0)) }],
    ['once an exercise is done', { plan: failedPlan(minutesAgo(5)), done: [{ id: 1 }] }],
    ['without consent', { plan: failedPlan(minutesAgo(5)), ai_consent: false }],
    ['when the plan came from the AI', { plan: { ...failedPlan(minutesAgo(5)), ai_model: 'openai/gpt-oss-120b' } }],
  ])('keeps the saved plan %s', async (_name, state) => {
    expect(await source(fakeDb(state))).toBe('cached');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
