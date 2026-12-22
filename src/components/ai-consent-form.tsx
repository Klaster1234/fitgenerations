import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

/** Asks for (or changes) permission to send the profile to the AI provider. */
export async function AiConsentForm({ consent }: { consent: boolean | null }) {
  const t = await getTranslations('AiConsent');

  return (
    <form action="/api/ai-consent" method="post" className="space-y-3">
      <p className="text-base">{t('body')}</p>
      <p className="text-base">
        {t('minor')}{' '}
        <Link href="/privacy" className="underline underline-offset-4">
          {t('privacyLink')}
        </Link>
      </p>
      {consent !== null && (
        <p className="text-base font-semibold">{t(consent ? 'statusOn' : 'statusOff')}</p>
      )}
      <div className="flex flex-wrap gap-3">
        {consent !== true && (
          <Button type="submit" name="consent" value="yes">
            {t('allow')}
          </Button>
        )}
        {consent !== false && (
          <Button type="submit" name="consent" value="no" variant="secondary">
            {t(consent ? 'turnOff' : 'decline')}
          </Button>
        )}
      </div>
    </form>
  );
}
