import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

const auth = { getUser: vi.fn(), refreshSession: vi.fn(), signInAnonymously: vi.fn() };
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth }) }));

import { updateSupabaseSession } from './proxy';

const none = (error: unknown) => ({ data: { user: null }, error });
const oldToken = new AuthApiError('invalid JWT', 403, 'bad_jwt');
const open = () =>
  updateSupabaseSession(new NextRequest('https://x.test/pl/plan'), NextResponse.next());

describe('updateSupabaseSession', () => {
  beforeEach(() => vi.resetAllMocks());

  it('keeps the visitor when the token of the previous database is exchanged', async () => {
    auth.getUser.mockResolvedValue(none(oldToken));
    auth.refreshSession.mockResolvedValue({ data: { user: { id: 'a' } }, error: null });
    await open();
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('does not replace the visitor when the exchange fails only for a moment', async () => {
    auth.getUser.mockResolvedValue(none(oldToken));
    auth.refreshSession.mockResolvedValue(none(new AuthRetryableFetchError('down', 503)));
    await open();
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('starts an anonymous visitor when there is no usable session', async () => {
    auth.getUser.mockResolvedValue(none(oldToken));
    auth.refreshSession.mockResolvedValue(none(new AuthApiError('gone', 400, 'refresh_token_not_found')));
    await open();
    expect(auth.signInAnonymously).toHaveBeenCalledOnce();
  });
});
