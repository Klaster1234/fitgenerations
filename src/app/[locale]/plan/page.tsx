import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AiConsentForm } from '@/components/ai-consent-form';
import { AppHeader } from '@/components/app-header';
import { CoachingSection } from '@/components/coaching-section';
import { DEFAULT_MIN_AGE, pickGuide } from '@/lib/exercise-guide';
import { DIFF_STYLE, DIFF_LABEL, normDifficulty } from '@/lib/difficulty';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { redirect } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { getStreak } from '@/lib/db/streak';
import { ensureTodayPlan, type DailyPlan } from '@/lib/ai/plan-service';
import { RegenerateButton } from './regenerate-button';
import { DoneButton } from './done-button';
import { NativeFeatures } from './native-features';
import type { OfflinePlan } from '@/lib/native';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { updateGroupCode } from '../settings/actions';

// Coaching fields (why_matters / pro_tip / key_focus) ship as JSONB with the
// same {en,pl,it,uk} shape as exercises.name. These helpers pull the
// profile-locale string (falling back to en) so CoachingSection receives
// plain strings instead of having to know about the JSONB envelope.
function pickLocaleText(jsonb: unknown, locale: string): string | null {
  if (!jsonb || typeof jsonb !== 'object') return null;
  const obj = jsonb as Record<string, unknown>;
  const val = obj[locale] ?? obj.en;
  return typeof val === 'string' ? val : null;
}

function pickLocaleArr(jsonb: unknown, locale: string): string[] | null {
  if (!jsonb || typeof jsonb !== 'object') return null;
  const obj = jsonb as Record<string, unknown>;
  const val = obj[locale] ?? obj.en;
  return Array.isArray(val) && val.every((v) => typeof v === 'string') ? val : null;
}

export default async function PlanPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  setRequestLocale(rawLocale);
  const locale = rawLocale as Locale;

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  // Proxy.ts auto-creates an anonymous session on protected paths, so
  // userData.user is essentially always populated here. The fallback
  // redirect to "/" handles the edge case where Supabase is unreachable.
  if (!userData.user) {
    redirect({ href: '/', locale });
  }

  const userId = userData.user!.id;

  // Force the tutorial+onboarding flow for fresh accounts so the AI plan is
  // actually tailored. Without this, anonymous users land on /plan with
  // default age=40 / locale=en and never see the wizard. New users are
  // sent to /tutorial first (3 short intro slides per Luigi's alpha-review
  // feedback), then the tutorial forwards them into /onboarding for the
  // 6-step form. Returning, fully-onboarded users skip both.
  const { data: onboardingState } = await supabase
    .from('profiles')
    .select('onboarded_at, trains_with_partner, interests, is_goalkeeper, group_code, ai_consent')
    .eq('id', userId)
    .maybeSingle();
  if (!onboardingState?.onboarded_at) {
    redirect({ href: '/tutorial', locale });
  }
  const trainsWithPartner = onboardingState?.trains_with_partner === true;
  const interests = (onboardingState?.interests as string[] | null) ?? [];
  const isFootball = interests.includes('football');
  const isGoalkeeper = isFootball && onboardingState?.is_goalkeeper === true;

  // Club session: if the user is in a group with a coach-defined session
  // (e.g. code SIKORNIK), surface it at the top of the plan - that is the
  // whole point of entering the code. Independent of the AI plan.
  type ClubSessionItem = {
    position: number;
    name: Record<string, string>;
    duration_minutes: number;
    video_url: string | null;
    note: Record<string, string> | null;
  };
  const groupCode = (onboardingState?.group_code as string | null) ?? null;
  let clubSession: ClubSessionItem[] = [];
  if (groupCode) {
    const { data: cs } = await supabase
      .from('group_session_items')
      .select('position, name, duration_minutes, video_url, note')
      .eq('group_code', groupCode)
      .order('position');
    clubSession = (cs ?? []) as ClubSessionItem[];
  }

  const today = new Date().toISOString().slice(0, 10);

  // Make sure today's plan exists (generates + persists if missing).
  // Calls the service directly - no same-origin fetch, no cookie forwarding.
  // Pass the URL locale as a fallback so unfilled profiles still get
  // localized plans.
  const ensured = await ensureTodayPlan(supabase, userId, { locale });

  // Fetch streak + today's done logs in parallel with the plan already loaded.
  const [streak, doneTodayRes] = await Promise.all([
    getStreak(userId),
    supabase
      .from('activity_logs')
      .select('exercise_id, exercises:exercise_id(slug)')
      .eq('user_id', userId)
      .eq('log_date', today),
  ]);

  const plan: DailyPlan | null = ensured.ok ? ensured.plan : null;

  const t = await getTranslations('Plan');
  // Difficulty chip labels (Easy/Medium/Pro) live in the Football namespace -
  // generic difficulty words reused here so /plan cards match /football.
  const tf = await getTranslations('Football');
  const tg = await getTranslations('Group');
  const ts = await getTranslations('Settings');
  const tc = await getTranslations('Common');
  const to = await getTranslations('Onboarding');
  const tn = await getTranslations('Native');
  const tai = await getTranslations('AiConsent');
  const tco = await getTranslations('Coaching');

  // Build set of exercise slugs done today.
  type DoneRow = { exercises: { slug: string } | { slug: string }[] | null };
  const doneSlugs = new Set<string>();
  for (const row of (doneTodayRes.data as DoneRow[] | null) ?? []) {
    if (!row.exercises) continue;
    if (Array.isArray(row.exercises)) {
      for (const e of row.exercises) doneSlugs.add(e.slug);
    } else {
      doneSlugs.add(row.exercises.slug);
    }
  }

  const items = plan?.items ?? [];
  const slugs = items.map((it) => it.exercise_slug);
  // Used to render the "see you tomorrow" retention banner - cheaper than
  // shipping push notifications for the MVP, addresses persona-audit P1 #12.
  const allDone = items.length > 0 && items.every((it) => doneSlugs.has(it.exercise_slug));
  type ExerciseRow = {
    slug: string;
    name: Record<string, string>;
    category: string;
    difficulty: string;
    min_age: number;
    video_url: string | null;
    why_matters: unknown;
    key_focus: unknown;
    pro_tip: unknown;
    description: unknown;
    guide?: unknown;
  };
  const { data: exercises } =
    slugs.length === 0
      ? { data: [] as ExerciseRow[] }
      : await supabase
          .from('exercises')
          .select('*')
          .in('slug', slugs);

  const byslug = new Map((exercises ?? []).map((e) => [e.slug, e]));
  const weather = plan?.weather ?? null;

  // Copy of this page for the iPhone app to show when there is no connection.
  const offlinePlan: OfflinePlan = {
    lang: locale,
    heading: tn('offlineHeading', { date: new Date(today).toLocaleDateString(locale) }),
    notice: tn('offlineNotice'),
    retry: tc('retry'),
    sections: [
      {
        title: tg('sessionTitle'),
        items: clubSession.map((item) => ({
          title: item.name?.[locale] ?? item.name?.en ?? '',
          detail: tg('sessionMinutes', { minutes: item.duration_minutes }),
          note: item.note?.[locale] ?? item.note?.en ?? '',
        })),
      },
      {
        title: t('todayTitle'),
        items: items.map((it) => ({
          title: pickLocaleText(byslug.get(it.exercise_slug)?.name, locale) ?? it.exercise_slug,
          detail: t('minutes', { count: it.duration_minutes }),
          note: it.ai_note,
        })),
      },
    ].filter((section) => section.items.length > 0),
  };

  return (
    <>
      <AppHeader />
      <main className="flex-1 px-6 py-10 max-w-3xl mx-auto w-full">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t('todayTitle')}</h1>
            {isFootball && (
              <span className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-warm/30 text-foreground text-sm font-medium">
                <span aria-hidden="true">⚽</span> {t('footballMode')}
              </span>
            )}
            {isGoalkeeper && (
              <span className="mt-2 ml-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-warm/30 text-foreground text-sm font-medium">
                <span aria-hidden="true">🧤</span> {t('goalkeeperMode')}
              </span>
            )}
            {weather && (
              <p className="mt-2 text-muted">
                {t('weatherFor', { city: weather.city })}: {weather.temperatureC}°C - {weather.description}
              </p>
            )}
          </div>
          <div className="text-right shrink-0">
            <div
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-brand-light text-brand-darker dark:bg-brand-dark/20 dark:text-foreground font-bold text-lg"
              aria-label={t('streakLabel') + ': ' + streak}
            >
              <span aria-hidden>🔥</span>
              <span>{streak}</span>
            </div>
            <p className="text-xs text-muted mt-1">{t('streakLabel')}</p>
          </div>
        </header>

        {onboardingState?.ai_consent == null && (
          <Card className="mb-6 border-2 border-brand/30">
            <CardHeader>
              <CardTitle className="text-xl">{tai('title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <AiConsentForm consent={null} />
            </CardContent>
          </Card>
        )}

        {clubSession.length > 0 && (
          <section className="mb-6">
            <Card className="border-2 border-brand/30">
              <CardHeader>
                <CardTitle className="text-xl">{tg('sessionTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="-mt-2 mb-4 text-sm text-muted">{tg('sessionLede')}</p>
                <ol className="space-y-3">
                  {clubSession.map((item, idx) => {
                    const name = item.name?.[locale] ?? item.name?.en ?? '';
                    return (
                      <li key={item.position} className="flex items-start gap-3">
                        <span
                          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light font-bold text-brand-darker"
                          aria-hidden
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold leading-snug">{name}</p>
                              <p className="text-sm text-muted">
                                {tg('sessionMinutes', { minutes: item.duration_minutes })}
                              </p>
                            </div>
                            {item.video_url && (
                              <a
                                href={item.video_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-12 shrink-0 items-center gap-1 px-2 text-base font-semibold text-brand-dark dark:text-brand underline hover:text-brand-dark"
                              >
                                <span aria-hidden>▸</span>
                                <span>{tg('sessionVideo')}</span>
                              </a>
                            )}
                          </div>
                          {(item.note?.[locale] ?? item.note?.en) && (
                            <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">
                              {item.note?.[locale] ?? item.note?.en}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>
          </section>
        )}

        {!plan ? (
        <Card>
          <CardContent className="p-6 text-center text-muted">{t('noPlanYet')}</CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {plan.ai_summary && (
            <Card>
              <CardContent className="p-6 text-base leading-relaxed whitespace-pre-line">
                {plan.ai_summary}
              </CardContent>
            </Card>
          )}

          {trainsWithPartner && (
            <Card className="border-2 border-accent/40 bg-accent-warm/15 dark:bg-accent/10">
              <CardContent className="p-5">
                <p className="text-base font-bold text-foreground">
                  <span aria-hidden className="mr-2">👯</span>
                  {t('partnerBannerTitle')}
                </p>
                <p className="mt-1.5 text-sm text-foreground/85 leading-relaxed">
                  {t('partnerBannerBody')}
                </p>
              </CardContent>
            </Card>
          )}

          <ol className="space-y-3">
            {items.map((it, i) => {
              const ex = byslug.get(it.exercise_slug);
              const name =
                ex && (ex.name as Record<string, string>)[locale]
                  ? (ex.name as Record<string, string>)[locale]
                  : it.exercise_slug;
              const done = doneSlugs.has(it.exercise_slug);
              const isPair = ex?.category === 'pair';
              const diff = ex ? normDifficulty(ex.difficulty) : null;
              return (
                <li key={it.order}>
                  <Card className={done ? 'border-success/40 bg-brand-light/30' : ''}>
                    <CardHeader>
                      <div className="flex items-start gap-3 justify-between">
                        <CardTitle className="text-lg">
                          {it.order}. {name}
                          {isPair && (
                            <span className="ml-2 inline-flex items-center align-middle px-2 py-0.5 rounded-full bg-accent-warm/30 text-foreground text-xs font-bold uppercase tracking-wide">
                              {t('partnerBadge')}
                            </span>
                          )}
                        </CardTitle>
                        <span className="flex items-center gap-2 shrink-0">
                          {diff && (
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-bold ring-1 ${DIFF_STYLE[diff]}`}
                            >
                              {tf(DIFF_LABEL[diff])}
                            </span>
                          )}
                          <span className="text-sm text-muted">
                            {t('minutes', { count: it.duration_minutes })}
                            {ex && ex.min_age > DEFAULT_MIN_AGE && (
                              <strong className="block text-foreground">{tco('fromAge', { age: ex.min_age })}</strong>
                            )}
                          </span>
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-base leading-relaxed">{it.ai_note}</p>
                      <div className="mt-4 flex items-center gap-3 flex-wrap">
                        <DoneButton
                          planId={plan.id}
                          exerciseSlug={it.exercise_slug}
                          durationMinutes={it.duration_minutes}
                          alreadyDone={done}
                        />
                        {ex?.video_url && (
                          <a
                            href={ex.video_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-base font-semibold text-brand-dark dark:text-brand hover:text-brand-dark underline inline-flex items-center gap-1 min-h-12 px-2"
                          >
                            <span aria-hidden>▸</span>
                            <span>{t('video')}</span>
                          </a>
                        )}
                      </div>
                      <CoachingSection
                        name={name}
                        steps={pickLocaleText(ex?.description, locale)}
                        guide={pickGuide(ex?.guide, locale)}
                        whyMatters={pickLocaleText(ex?.why_matters, locale)}
                        keyFocus={pickLocaleArr(ex?.key_focus, locale)}
                        proTip={pickLocaleText(ex?.pro_tip, locale)}
                        defaultOpen={isFootball && i === 0}
                      />
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ol>

            {allDone && (
              <Card className="border-2 border-success/40 bg-brand-light/40">
                <CardContent className="p-6 text-center">
                  <p className="text-2xl font-bold text-brand-darker dark:text-brand">
                    {t('allDoneTitle')}
                  </p>
                  <p className="mt-2 text-base text-foreground/90 leading-relaxed">
                    {t('allDoneBody', { count: streak })}
                  </p>
                </CardContent>
              </Card>
            )}

            <div className="pt-4 flex justify-center">
              <RegenerateButton />
            </div>
          </div>
        )}

        <NativeFeatures plan={offlinePlan.sections.length > 0 ? offlinePlan : null} />

        <Card className="mt-6 shadow-card border-border/60">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold">{ts('groupTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{ts('groupHint')}</p>
            <form action={updateGroupCode} className="mt-3 flex flex-wrap items-center gap-3">
              <Label htmlFor="plan-group-code" className="sr-only">
                {ts('groupTitle')}
              </Label>
              <Input
                id="plan-group-code"
                name="group_code"
                defaultValue={groupCode ?? ''}
                placeholder={to('groupCodePlaceholder')}
                maxLength={12}
                pattern="[A-Za-z0-9]{4,12}"
                autoComplete="off"
                className="uppercase max-w-[12rem]"
              />
              <Button type="submit">{tc('save')}</Button>
            </form>
            {groupCode && (
              <p className="mt-2 text-sm text-muted">{ts('groupCurrent', { code: groupCode })}</p>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
