import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * POST /api/ai-consent (consent=yes|no), then back to the page it came from.
 *
 * A plain HTML form post on purpose: server action transitions sometimes never
 * finish on the client (vercel/next.js#97990), and a consent switch must not
 * keep showing the old state.
 */
export async function POST(request: Request) {
  const formData = await request.formData();
  const consent = formData.get('consent');
  // One leading slash only: '//host' would send the browser to another site.
  const back = new URL(request.headers.get('referer') ?? '/', request.url).pathname.replace(/^\/+/, '/');
  const goBack = new Response(null, { status: 303, headers: { Location: back } });
  if (consent !== 'yes' && consent !== 'no') return goBack;

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return goBack;

  const { error } = await supabase
    .from('profiles')
    .update({ ai_consent: consent === 'yes', ai_consent_at: new Date().toISOString() })
    .eq('id', userData.user.id);
  if (error) {
    console.error('[ai-consent] failed', error);
    return goBack;
  }

  // Rebuild today's plan with or without AI, same as settings/updateInterests.
  await supabase
    .from('daily_plans')
    .delete()
    .eq('user_id', userData.user.id)
    .eq('plan_date', new Date().toISOString().slice(0, 10));

  return goBack;
}
