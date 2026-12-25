/** exercises.guide[locale], see supabase/migrations/0041_exercise_guides.sql */
export type Guide = { mistake?: string; safety?: string; easier?: string; harder?: string };

export function pickGuide(jsonb: unknown, locale: string): Guide | null {
  const obj = jsonb as Record<string, Guide> | null | undefined;
  return obj?.[locale] ?? obj?.en ?? null;
}
