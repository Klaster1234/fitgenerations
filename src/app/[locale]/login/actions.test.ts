// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ getUser: vi.fn(), signInWithPassword: vi.fn() }));
const admin = vi.hoisted(() => ({ rpc: vi.fn(), auth: { admin: { updateUserById: vi.fn(), createUser: vi.fn() } } }));
const redirect = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => ({ auth }) }));
vi.mock('@/lib/supabase/admin', () => ({ createSupabaseAdminClient: () => admin }));
vi.mock('@/i18n/navigation', () => ({ redirect }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { signupAction } from './actions';

const email = 'tester@example.com';
const password = 'example-pass-1';
const account = { email, password, email_confirm: true, app_metadata: { app: 'fgst' } };
const { updateUserById, createUser } = admin.auth.admin;
const signup = () => {
  const form = new FormData();
  Object.entries({ email, password, locale: 'pl', is_trainer: '' }).forEach(([k, v]) => form.set(k, v));
  return signupAction({ ok: false }, form);
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', is_anonymous: true } } });
  auth.signInWithPassword.mockResolvedValue({ error: null });
  admin.rpc.mockResolvedValue({ data: false, error: null });
  updateUserById.mockResolvedValue({ error: null });
  createUser.mockResolvedValue({ error: null });
});

it('keeps the anonymous account and marks its email as unconfirmed for other apps', async () => {
  expect(await signup()).toEqual({ ok: true });
  expect(updateUserById).toHaveBeenCalledWith('u1', account);
  expect(createUser).not.toHaveBeenCalled();
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email, password });
  expect(redirect).toHaveBeenCalledWith({ href: '/plan', locale: 'pl' });
});

it.each([null, { id: 'u2', is_anonymous: false }])('creates a new account without touching the current one (%s)', async (user) => {
  auth.getUser.mockResolvedValue({ data: { user } });
  expect(await signup()).toEqual({ ok: true });
  expect(createUser).toHaveBeenCalledWith({ ...account, user_metadata: { app: 'fgst' } });
  expect(updateUserById).not.toHaveBeenCalled();
});

it('reports a taken email and changes nothing', async () => {
  admin.rpc.mockResolvedValue({ data: true, error: null });
  expect(await signup()).toEqual({ ok: false, error: 'userAlreadyExists' });
  expect(updateUserById).not.toHaveBeenCalled();
  expect(redirect).not.toHaveBeenCalled();
});

it.each([true, false])('does not call an unknown error a taken email (anonymous=%s)', async (is_anonymous) => {
  auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', is_anonymous } } });
  const error = { code: 'something_new', status: 422 };
  updateUserById.mockResolvedValue({ error });
  createUser.mockResolvedValue({ error });
  expect(await signup()).toEqual({ ok: false, error: 'serverError' });
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
});
