'use client';

import { useActionState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Link } from '@/i18n/navigation';
import { submitChallengeVideo, type SubmitState } from './actions';

const initialState: SubmitState = { ok: false };

export function SubmitForm({ isMinor = false }: { isMinor?: boolean }) {
  const t = useTranslations('Challenge');
  const tc = useTranslations('Common');
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(submitChallengeVideo, initialState);

  if (state.ok) {
    return (
      <p className="p-4 rounded-xl bg-brand-light text-brand-darker dark:text-foreground text-base" role="status">
        {t('submitted')}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {/* Pass the current locale so the server action can tag the row with a
          country bucket (pl/it/uk/eu) for feed filtering. */}
      <input type="hidden" name="locale" value={locale} />
      <div>
        <Label htmlFor="url">{t('urlLabel')}</Label>
        <Input
          id="url"
          name="url"
          type="url"
          placeholder="https://youtube.com/shorts/..."
          required
        />
        <p className="mt-1 text-sm text-muted">{t('urlHint')}</p>
      </div>

      <div>
        <Label htmlFor="caption">{t('captionLabel')}</Label>
        <Input id="caption" name="caption" type="text" maxLength={280} />
      </div>

      {/* Senior-friendly checkbox: label is fully clickable (browser default),
          padding bumped for 44px+ touch target, text bumped to base. */}
      {/* Public wall is opt-in (unticked by default). Under-16s don't get
          the option at all; the server action enforces the same rule. */}
      {isMinor ? (
        <p className="text-base text-muted py-3">{t('publicMinorNote')}</p>
      ) : (
        <label className="inline-flex items-center gap-3 text-base py-3 cursor-pointer">
          <input
            type="checkbox"
            name="isPublic"
            value="true"
            className="h-6 w-6 shrink-0 accent-brand cursor-pointer"
          />
          <span>{t('publicLabel')}</span>
        </label>
      )}

      {state.error && (
        <p role="alert" className="text-sm text-danger" aria-live="polite">
          {state.error}
        </p>
      )}

      <p className="text-base text-muted">
        {t.rich('termsNote', {
          terms: (chunks) => (
            <Link href="/terms" className="underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? tc('loading') : t('submitCta')}
      </Button>
    </form>
  );
}
