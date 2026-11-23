import { notFound } from 'next/navigation';

// Catch-all for unknown paths under a locale (e.g. /pl/whatever). Without it
// Next.js serves its built-in English 404 instead of [locale]/not-found.tsx,
// so the visitor lost the language, the header and the way back.
export default function CatchAllNotFound() {
  notFound();
}
