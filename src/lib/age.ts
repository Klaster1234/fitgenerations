/**
 * AI, training notes and #SmartMoveChallenge need this age. Below it the GDPR
 * asks for a parent's verified consent (Article 8), which the app does not
 * collect. An unknown age counts as younger.
 */
export function is16OrOlder(age: number | null | undefined): boolean {
  return typeof age === 'number' && age >= 16;
}
