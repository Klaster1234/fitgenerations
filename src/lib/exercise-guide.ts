/** exercises.guide[locale], see supabase/migrations/0041_exercise_guides.sql */
export type Guide = { mistake?: string; safety?: string; easier?: string; harder?: string };

/** Most cards start at 6 or 8; only a higher minimum age is shown on the card. */
export const DEFAULT_MIN_AGE = 8;

export function pickGuide(jsonb: unknown, locale: string): Guide | null {
  const obj = jsonb as Record<string, Guide> | null | undefined;
  return obj?.[locale] ?? obj?.en ?? null;
}
