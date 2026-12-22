import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const bodySchema = z.object({ id: z.string().uuid(), decision: z.enum(['approve', 'hide']) });

/**
 * POST /api/review-video (id, decision=approve|hide), then back to the list.
 * A plain form post for the same reason as /api/ai-consent. The database
 * function checks that the caller is a reviewer (migration 0040).
 */
export async function POST(request: Request) {
  const goBack = (query = '') =>
    new Response(null, { status: 303, headers: { Location: `/challenge/review${query}` } });

  const parsed = bodySchema.safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) return goBack('?error=1');

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('review_video', {
    p_id: parsed.data.id,
    p_approve: parsed.data.decision === 'approve',
  });
  if (error) {
    console.error('[review-video] failed', error);
    return goBack('?error=1');
  }
  return goBack();
}
