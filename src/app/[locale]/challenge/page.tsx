import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AppHeader } from '@/components/app-header';
import { is16OrOlder } from '@/lib/age';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { redirect } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { SubmitForm } from './submit-form';

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  setRequestLocale(rawLocale);
  const locale = rawLocale as Locale;

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  // Proxy auto-signs-in anonymously; fall back to landing if Supabase is down.
  if (!userData.user) {
    redirect({ href: '/', locale });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('age')
    .eq('id', userData.user!.id)
    .maybeSingle();
  // Ask for the age first, the same way as /plan does.
  if (profile?.age == null) {
    redirect({ href: '/tutorial', locale });
  }

  const t = await getTranslations('Challenge');

  if (!is16OrOlder(profile?.age)) {
    return (
      <>
        <AppHeader />
        <main className="flex-1 px-4 sm:px-6 py-10 max-w-3xl mx-auto w-full">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">#SmartMoveChallenge</h1>
          <p className="mt-4 text-base">{t('notForAge')}</p>
        </main>
      </>
    );
  }

  const { data: videos } = await supabase
    .from('challenge_videos')
    .select('id, url, caption, created_at, user_id, country')
    .eq('is_public', true)
    // RLS also shows people their own unapproved rows; keep those out.
    .not('approved_at', 'is', null)
    .order('created_at', { ascending: false })
    .limit(30);

  type Video = {
    id: string;
    url: string;
    caption: string | null;
    created_at: string;
    country: string | null;
  };
  const list = (videos as Video[] | null) ?? [];

  // Country bucket → flag emoji shown next to each card. Keep the set small
  // - Erasmus+ project partners are PL + IT, plus UA (refugees) and EU.
  const COUNTRY_FLAG: Record<string, string> = {
    pl: '🇵🇱',
    it: '🇮🇹',
    uk: '🇺🇦',
    eu: '🇪🇺',
    other: '🌍',
  };

  return (
    <>
      <AppHeader />
      <main className="flex-1 px-4 sm:px-6 py-10 max-w-3xl mx-auto w-full">
        <header>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">#SmartMoveChallenge</h1>
          <p className="mt-2 text-muted text-base leading-relaxed">{t('intro')}</p>
        </header>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">{t('submitTitle')}</h2>
          <Card className="mt-3">
            <CardContent className="p-6">
              <SubmitForm />
            </CardContent>
          </Card>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-semibold">{t('feedTitle')}</h2>
          {list.length === 0 ? (
            <Card className="mt-3">
              <CardContent className="p-6 text-muted text-center">
                {t('feedEmpty')}
              </CardContent>
            </Card>
          ) : (
            <ul className="mt-3 grid sm:grid-cols-2 gap-3">
              {list.map((v) => {
                let host = '';
                try {
                  host = new URL(v.url).host.replace(/^www\./, '');
                } catch {
                  host = '';
                }
                const flag = v.country ? COUNTRY_FLAG[v.country] : null;
                return (
                  <li key={v.id}>
                    <Card>
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-base flex items-center gap-2">
                            {flag && (
                              <span className="text-lg leading-none" aria-hidden>
                                {flag}
                              </span>
                            )}
                            <span>{host}</span>
                          </CardTitle>
                          <span className="text-xs text-muted">
                            {new Date(v.created_at).toLocaleDateString(locale)}
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {v.caption && <p className="text-base mb-3">{v.caption}</p>}
                        <a
                          href={v.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-sm font-semibold text-brand-darker dark:text-brand underline break-all"
                        >
                          ▸ {t('watchCta')}
                        </a>
                        <a
                          href={`mailto:kontakt@zieloneslaskie.pl?subject=${encodeURIComponent(`Smart TrAIner: report video ${v.id}`)}`}
                          className="ml-4 inline-flex min-h-12 items-center text-sm text-muted underline"
                        >
                          {t('report')}
                        </a>
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
