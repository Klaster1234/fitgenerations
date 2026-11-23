'use client';

import { useTransition } from 'react';
import { Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type Locale } from '@/i18n/routing';

const labels: Record<Locale, string> = {
  en: 'English',
  pl: 'Polski',
  it: 'Italiano',
  uk: 'Українська',
};

/**
 * Language picker. On phones (< sm) the visible pill shows only the short
 * code (PL / IT / EN / UK) so the header fits in 360-390 px; from sm up it
 * shows the full language name. The real <select> sits transparently on top
 * of the pill, so the native picker (with full names) still opens on tap and
 * keyboard / screen-reader users get a standard control.
 */
export function LocaleSwitcher() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const t = useTranslations('Nav');

  return (
    <label className="relative inline-flex shrink-0 items-center gap-1.5 min-h-12 rounded-full border border-foreground/15 dark:border-foreground/20 bg-surface-2 px-3 text-sm font-semibold text-foreground hover:border-foreground/30 hover:bg-surface transition-colors focus-within:ring-2 focus-within:ring-foreground/30">
      <span className="sr-only">{t('langSwitcher')}</span>
      <Globe className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden />
      <span aria-hidden className="sm:hidden">
        {locale.toUpperCase()}
      </span>
      <span aria-hidden className="hidden sm:inline whitespace-nowrap">
        {labels[locale]}
      </span>
      <select
        value={locale}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as Locale;
          startTransition(() => {
            router.replace(pathname, { locale: next });
          });
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer focus:outline-none"
      >
        {routing.locales.map((l) => (
          <option key={l} value={l}>
            {labels[l as Locale]}
          </option>
        ))}
      </select>
    </label>
  );
}
