// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => ({ rpc }) }));

import { POST } from './route';

const id = '7d8f1c1e-2f64-4a53-9f0b-0a4f3f1f7c11';
const post = async (fields: Record<string, string>) => {
  const res = await POST(new Request('http://x/api/review-video', { method: 'POST', body: new URLSearchParams(fields) }));
  return res.headers.get('location');
};

beforeEach(() => rpc.mockReset().mockResolvedValue({ error: null }));

it.each([['approve', true], ['hide', false]])('%s sends p_approve=%s', async (decision, p_approve) => {
  expect(await post({ id, decision })).toBe('/challenge/review');
  expect(rpc).toHaveBeenCalledWith('review_video', { p_id: id, p_approve });
});

it('does not touch the database without a clear decision', async () => {
  expect(await post({ id, decision: 'yes' })).toBe('/challenge/review?error=1');
  expect(await post({ id: '1', decision: 'approve' })).toBe('/challenge/review?error=1');
  expect(rpc).not.toHaveBeenCalled();
});

it('says so when the database refuses', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  rpc.mockResolvedValue({ error: { code: '42501' } });
  expect(await post({ id, decision: 'approve' })).toBe('/challenge/review?error=1');
});
