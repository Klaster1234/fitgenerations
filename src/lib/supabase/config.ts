/**
 * Public Supabase connection for Smart TrAIner.
 *
 * These are PUBLIC values: the project URL and the publishable key are shipped
 * to the browser and protected by Row Level Security, so keeping them here is
 * not a secret leak.
 *
 * The database is shared with other Klaster projects. Smart TrAIner lives in
 * its own `fgst` schema; `public` belongs to another app.
 */
export const SUPABASE_URL = 'https://hbycnavvvecvcvmeomza.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_WsK2Ma7eIitkfbMVKIV7bA_Gs8Rk-NE';

export const SUPABASE_OPTIONS = {
  // Typed as 'public' because that is how supabase-js types the client our helpers accept.
  db: { schema: 'fgst' as string as 'public' },
  // Cookie name of the database used until December 2026. Most accounts have no
  // email or password, so a new name would cut people off from their plans.
  cookieOptions: { name: 'sb-mdsxfxotosewzefcbojm-auth-token' },
};
