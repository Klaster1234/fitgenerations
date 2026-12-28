// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ getUser: vi.fn(), updateUser: vi.fn(), signUp: vi.fn() }));
const redirect = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => ({ auth }) }));
vi.mock('@/i18n/navigation', () => ({ redirect }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { signupAction } from './actions';

const email = 'tester@example.com';
const password = 'example-pass-1';
const signup = () => {
  const form = new FormData();
  Object.entries({ email, password, locale: 'pl', is_trainer: '' }).forEach(([k, v]) => form.set(k, v));
  return signupAction({ ok: false }, form);
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  auth.getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
});

it('finishes a half-done signup when the password was already saved', async () => {
  auth.updateUser
    .mockResolvedValueOnce({ error: { code: 'same_password', status: 422 } })
    .mockResolvedValueOnce({ error: null });
  expect(await signup()).toEqual({ ok: true });
  expect(auth.updateUser.mock.calls).toEqual([[{ email, password }], [{ email }]]);
  expect(redirect).toHaveBeenCalledWith({ href: '/plan', locale: 'pl' });
});

it('still reports a taken email on the retry', async () => {
  auth.updateUser
    .mockResolvedValueOnce({ error: { code: 'same_password', status: 422 } })
    .mockResolvedValueOnce({ error: { code: 'email_exists', status: 422 } });
  expect(await signup()).toEqual({ ok: false, error: 'userAlreadyExists' });
  expect(redirect).not.toHaveBeenCalled();
});

it.each([true, false])('does not call an unknown error a taken email (anonymous=%s)', async (is_anonymous) => {
  auth.getUser.mockResolvedValue({ data: { user: is_anonymous ? { is_anonymous } : null } });
  const error = { code: 'something_new', status: 422 };
  auth.updateUser.mockResolvedValue({ error });
  auth.signUp.mockResolvedValue({ data: {}, error });
  expect(await signup()).toEqual({ ok: false, error: 'serverError' });
});
