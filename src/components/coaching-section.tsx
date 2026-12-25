'use client';
import { useTranslations } from 'next-intl';
import { Lightbulb, Target, Trophy, ChevronRight, ListOrdered, TriangleAlert, ShieldCheck, ArrowDown, ArrowUp } from 'lucide-react';
import type { Guide } from '@/lib/exercise-guide';

type Props = {
  /** Exercise name, read out by screen readers after the toggle label. */
  name: string;
  /** Position and numbered steps, one per line. */
  steps?: string | null;
  guide?: Guide | null;
  whyMatters: string | null;
  keyFocus: string[] | null;
  proTip: string | null;
  /** When true (e.g. for football users) opens the section by default. */
  defaultOpen?: boolean;
};

/**
 * Expandable coaching content for an exercise card: steps, why_matters,
 * key_focus, pro_tip and the guide (mistake, safety, easier, harder) from the
 * exercises table. Returns null when nothing is populated.
 *
 * Collapsed state is a light "chevron + label" toggle (no heavy bordered box);
 * the content reveals on a subtle surface panel when opened.
 */
export function CoachingSection({ name, steps, guide, whyMatters, keyFocus, proTip, defaultOpen = false }: Props) {
  const t = useTranslations('Coaching');
  const hasFocus = Array.isArray(keyFocus) && keyFocus.length > 0;
  if (!steps && !guide && !whyMatters && !hasFocus && !proTip) return null;
  const lines = steps?.split('\n') ?? [];
  const isStep = (line: string) => /^\d+\. /.test(line);
  const numbered = lines.filter(isStep);
  // Football cards open with "Set-up: ..."; the label is bold like the others.
  const intro = lines.filter((l) => !isStep(l)).join('\n');
  const label = numbered.length > 0 ? (intro.match(/^[^:.]+:/)?.[0] ?? '') : '';
  const notes = [
    { key: 'mistake', text: guide?.mistake, Icon: TriangleAlert },
    { key: 'easier', text: guide?.easier, Icon: ArrowDown },
    { key: 'harder', text: guide?.harder, Icon: ArrowUp },
  ] as const;

  return (
    <details open={defaultOpen} className="group mt-3">
      <summary className="flex items-center gap-1.5 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden min-h-11 text-sm font-semibold text-brand-darker dark:text-brand">
        <ChevronRight
          className="w-4 h-4 shrink-0 transition-transform duration-200 group-open:rotate-90"
          strokeWidth={2.5}
          aria-hidden="true"
        />
        {t('expand')}
        <span className="sr-only">: {name}</span>
      </summary>
      <div className="mt-2 space-y-3 rounded-md bg-surface-2 p-3 text-base leading-relaxed">
        {guide?.safety && (
          <div className="flex gap-2.5 rounded-md border-l-4 border-amber-500 bg-amber-500/15 p-3">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-1 text-amber-800 dark:text-amber-400" aria-hidden="true" />
            <p>
              <strong className="text-foreground">{t('safety')}: </strong>
              {guide.safety}
            </p>
          </div>
        )}
        {steps && (
          <div className="flex gap-2.5">
            <ListOrdered className="w-4 h-4 shrink-0 mt-0.5 text-brand-dark dark:text-brand" aria-hidden="true" />
            <div>
              <p className="whitespace-pre-line">
                {label && <strong className="text-foreground">{label}</strong>}
                {intro.slice(label.length)}
              </p>
              {numbered.length > 0 && (
                <ol className="list-decimal pl-5 space-y-0.5 mt-0.5">
                  {numbered.map((s) => <li key={s}>{s.replace(/^\d+\. /, '')}</li>)}
                </ol>
              )}
            </div>
          </div>
        )}
        {whyMatters && (
          <div className="flex gap-2.5">
            <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" aria-hidden="true" />
            <p>
              <strong className="text-foreground">{t('whyMatters')}: </strong>
              {whyMatters}
            </p>
          </div>
        )}
        {hasFocus && (
          <div className="flex gap-2.5">
            <Target className="w-4 h-4 shrink-0 mt-0.5 text-brand-dark dark:text-brand" aria-hidden="true" />
            <div>
              <strong className="text-foreground">{t('keyFocus')}:</strong>
              <ul className="list-disc pl-5 space-y-0.5 mt-0.5">
                {keyFocus?.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          </div>
        )}
        {notes.map(
          ({ key, text, Icon }) =>
            text && (
              <div key={key} className="flex gap-2.5">
                <Icon className="w-4 h-4 shrink-0 mt-0.5 text-brand-dark dark:text-brand" aria-hidden="true" />
                <p>
                  <strong className="text-foreground">{t(key)}: </strong>
                  {text}
                </p>
              </div>
            ),
        )}
        {proTip && (
          <div className="flex gap-2.5">
            <Trophy className="w-4 h-4 shrink-0 mt-0.5 text-yellow-600" aria-hidden="true" />
            <p>
              <strong className="text-foreground">{t('proTip')}: </strong>
              <span className="italic">{proTip}</span>
            </p>
          </div>
        )}
      </div>
    </details>
  );
}
