import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

/**
 * Erasmus+ co-funding acknowledgment footer.
 * Required by EU funding rules - must be visible on every public page.
 *
 * The badge is the official file for the page language (only scaled down), from
 * https://ec.europa.eu/regional_policy/information-sources/logo-download-center_en
 */
export async function EuFooter() {
  const t = await getTranslations('Footer');
  const locale = await getLocale();

  return (
    <footer className="relative z-10 mt-auto border-t border-border bg-surface">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          {/* White card: the official emblem file needs a light background. */}
          <div className="shrink-0 max-w-full rounded-md bg-white p-3 shadow-soft">
            <Image
              src={`/eu/co-funded-${locale}.png`}
              alt={t('cofundedTitle')}
              width={280}
              height={63}
              unoptimized
              className="block w-[280px] max-w-full h-auto"
            />
          </div>

          <div className="flex-1 text-base leading-relaxed text-muted">
            <p>{t('cofundedBody')}</p>
            <p className="mt-3 text-sm leading-relaxed">{t('disclaimer')}</p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row gap-3 justify-between text-sm text-muted">
          <p>
            © 2026 Spółdzielnia Socjalna Zielone Śląskie · EURO-NET ·{' '}
            <span className="text-foreground font-medium">Project ID 101245857</span>
          </p>
          <p className="flex items-center gap-x-4 gap-y-1 flex-wrap">
            <Link
              href="/privacy"
              className="hover:text-brand underline underline-offset-4 inline-flex items-center min-h-11 px-2 text-sm text-foreground"
            >
              {t('privacyLink')}
            </Link>
            <Link
              href="/terms"
              className="hover:text-brand underline underline-offset-4 inline-flex items-center min-h-11 px-2 text-sm text-foreground"
            >
              {t('termsLink')}
            </Link>
            <a
              href="https://erasmus-plus.ec.europa.eu/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-brand underline underline-offset-4 inline-flex items-center min-h-11 px-2"
            >
              Erasmus+ Sport
            </a>
            <a
              href="https://github.com/Klaster1234/fitgenerations"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-brand underline underline-offset-4 inline-flex items-center min-h-11 px-2"
            >
              Open source
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
