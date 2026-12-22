import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Card, CardContent } from '@/components/ui/card';
import { AiConsentForm } from '@/components/ai-consent-form';
import { AppHeader } from '@/components/app-header';
import { Button } from '@/components/ui/button';
import { is16OrOlder } from '@/lib/age';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { redirect } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OnboardingWizard, type OnboardingDefaults } from '../onboarding/wizard';
import { updateGroupCode, updateInterests, updateTrainingPreferences } from './actions';

const INTEREST_KEYS = ['fitness', 'football', 'green'] as const;

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  setRequestLocale(rawLocale);
  const locale = rawLocale as Locale;

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    redirect({ href: '/', locale });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('age, fitness_level, interests, equipment, goals, city, trains_with_partner, group_code, is_goalkeeper, training_preferences, ai_consent')
    .eq('id', userData.user!.id)
    .maybeSingle();

  const defaults: OnboardingDefaults = {
    age: profile?.age ?? null,
    fitness_level: (profile?.fitness_level as OnboardingDefaults['fitness_level']) ?? null,
    interests: (profile?.interests as string[] | null) ?? null,
    equipment: (profile?.equipment as string[] | null) ?? null,
    goals: (profile?.goals as string[] | null) ?? null,
    city: profile?.city ?? null,
    trains_with_partner: profile?.trains_with_partner ?? null,
    group_code: profile?.group_code ?? null,
    is_goalkeeper: profile?.is_goalkeeper ?? null,
  };

  const t = await getTranslations('Settings');
  const ti = await getTranslations('Interests');
  const tc = await getTranslations('Common');
  const to = await getTranslations('Onboarding');
  const ta = await getTranslations('Account');
  const tai = await getTranslations('AiConsent');

  const savedInterests = (profile?.interests as string[] | null) ?? [];
  const savedGoalkeeper = profile?.is_goalkeeper === true;
  const savedGroupCode = profile?.group_code ?? '';
  const savedPreferences = profile?.training_preferences ?? '';

  return (
    <>
      <AppHeader />
      <main className="flex-1 px-6 py-10 max-w-xl mx-auto w-full">
        <header className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            {t('title')}
          </h1>
          <p className="mt-3 text-lg text-muted text-pretty">{t('subtitle')}</p>
        </header>

        <Card className="shadow-card border-border/60 mb-6">
          <CardContent className="p-7 sm:p-8">
            <section className="space-y-3" aria-labelledby="interests-heading">
              <h2 id="interests-heading" className="text-xl font-medium">
                {ti('settingsTitle')}
              </h2>
              <p className="text-base text-muted">{ti('settingsHint')}</p>
              <form action={updateInterests} className="space-y-2">
                {INTEREST_KEYS.map((key) => (
                  <label
                    key={key}
                    className="flex items-center gap-3 min-h-12 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      name="interests"
                      value={key}
                      defaultChecked={savedInterests.includes(key)}
                      className="w-5 h-5 accent-brand"
                    />
                    <span className="text-base">{ti(key)}</span>
                  </label>
                ))}
                <label className="flex items-center gap-3 min-h-12 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_goalkeeper"
                    defaultChecked={savedGoalkeeper}
                    className="w-5 h-5 accent-brand"
                  />
                  <span className="text-base">{ti('goalkeeper')}</span>
                </label>
                <Button type="submit" className="mt-4">
                  {tc('save')}
                </Button>
              </form>
            </section>
          </CardContent>
        </Card>

        <Card className="shadow-card border-border/60 mb-6">
          <CardContent className="p-7 sm:p-8">
            <section className="space-y-3" aria-labelledby="group-code-heading">
              <h2 id="group-code-heading" className="text-xl font-medium">
                {t('groupTitle')}
              </h2>
              <p className="text-base text-muted">{t('groupHint')}</p>
              <form action={updateGroupCode} className="space-y-3">
                <Label htmlFor="settings-group-code" className="sr-only">
                  {t('groupTitle')}
                </Label>
                <Input
                  id="settings-group-code"
                  name="group_code"
                  defaultValue={savedGroupCode}
                  placeholder={to('groupCodePlaceholder')}
                  maxLength={12}
                  pattern="[A-Za-z0-9]{4,12}"
                  autoComplete="off"
                  className="uppercase"
                />
                {savedGroupCode !== '' && (
                  <p className="text-base">
                    {t('groupCurrent', { code: savedGroupCode })}{' '}
                    <Link
                      href={`/group/${savedGroupCode}`}
                      className="text-brand-darker dark:text-brand underline underline-offset-4"
                    >
                      {t('groupView')}
                    </Link>
                  </p>
                )}
                <Button type="submit">
                  {tc('save')}
                </Button>
              </form>
            </section>
          </CardContent>
        </Card>

        {is16OrOlder(profile?.age) && (
          <>
            <Card className="shadow-card border-border/60 mb-6">
              <CardContent className="p-7 sm:p-8">
                <section className="space-y-3" aria-labelledby="preferences-heading">
                  <h2 id="preferences-heading" className="text-xl font-medium">
                    {t('preferencesTitle')}
                  </h2>
                  <p className="text-base text-muted">{t('preferencesHint')}</p>
                  <form action={updateTrainingPreferences} className="space-y-3">
                    <Label htmlFor="settings-preferences" className="sr-only">
                      {t('preferencesTitle')}
                    </Label>
                    <textarea
                      id="settings-preferences"
                      name="training_preferences"
                      defaultValue={savedPreferences}
                      placeholder={t('preferencesPlaceholder')}
                      maxLength={500}
                      rows={4}
                      className="flex w-full rounded-xl border-2 border-foreground/20 dark:border-foreground/35 bg-surface-2 px-4 py-3 text-base text-foreground shadow-sm placeholder:text-muted hover:border-foreground/40 dark:hover:border-foreground/50 transition-colors outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:bg-background resize-y"
                    />
                    <p className="text-base text-muted">{t('preferencesConsent')}</p>
                    <Button type="submit">
                      {tc('save')}
                    </Button>
                  </form>
                </section>
              </CardContent>
            </Card>

            <Card className="shadow-card border-border/60 mb-6">
              <CardContent className="p-7 sm:p-8">
                <section className="space-y-3" aria-labelledby="ai-heading">
                  <h2 id="ai-heading" className="text-xl font-medium">
                    {tai('title')}
                  </h2>
                  <AiConsentForm consent={profile?.ai_consent ?? null} />
                </section>
              </CardContent>
            </Card>
          </>
        )}

        <Card className="shadow-card border-border/60">
          <CardContent className="p-7 sm:p-8">
            <OnboardingWizard defaults={defaults} />
          </CardContent>
        </Card>

        <nav className="mt-6 flex flex-col items-center gap-2">
          {!userData.user!.is_anonymous && (
            <Link href="/account/export" className="py-3 text-base underline underline-offset-4">
              {ta('exportTitle')}
            </Link>
          )}
          <Link href="/account/delete" className="py-3 text-base text-danger underline underline-offset-4">
            {ta('deleteTitle')}
          </Link>
        </nav>
      </main>
    </>
  );
}
