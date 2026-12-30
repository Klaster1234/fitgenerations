import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_OPTIONS } from './config';

/** Service-role client: bypasses RLS on a shared database. Only for creating accounts. */
export function createSupabaseAdminClient() {
  return createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    db: SUPABASE_OPTIONS.db,
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
