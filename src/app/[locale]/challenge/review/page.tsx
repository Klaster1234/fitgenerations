import { getTranslations, setRequestLocale } from "next-intl/server";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Video = {
  id: string;
  url: string;
  caption: string | null;
  created_at: string;
  approved_at: string | null;
};

/** Waiting and published #SmartMoveChallenge videos, for people listed in video_reviewers. */
export default async function VideoReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("videos_to_review");
  const noAccess = error?.code === "42501";
  if (error && !noAccess) console.error("[video-review] list failed", error);
  const videos = (data as Video[] | null) ?? [];
  const waiting = videos.filter((v) => !v.approved_at);
  const published = videos.filter((v) => v.approved_at);

  const t = await getTranslations("VideoReview");
  const tc = await getTranslations("Common");

  const list = (items: Video[]) => (
    <ul className="mt-3 space-y-3">
      {items.map((v) => (
        <li key={v.id}>
          <Card>
            <CardContent className="p-6 space-y-3">
              <p className="text-sm text-muted">
                {new Date(v.created_at).toLocaleDateString(locale)}
              </p>
              {v.approved_at && (
                // Same number as in the subject of a report (challenge/page.tsx).
                <p className="text-sm text-muted break-all">
                  {t("number", { id: v.id })}
                </p>
              )}
              {v.caption && (
                <p className="text-base break-words">{v.caption}</p>
              )}
              <a
                id={v.id}
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-base underline underline-offset-4 break-all"
              >
                {v.url}
              </a>
              <form
                action="/api/review-video"
                method="post"
                className="flex flex-wrap gap-3"
              >
                <input type="hidden" name="id" value={v.id} />
                {!v.approved_at && (
                  <Button
                    type="submit"
                    name="decision"
                    value="approve"
                    aria-describedby={v.id}
                  >
                    {t("approve")}
                  </Button>
                )}
                <Button
                  type="submit"
                  name="decision"
                  value="hide"
                  variant="secondary"
                  aria-describedby={v.id}
                >
                  {t("hide")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <AppHeader />
      <main className="flex-1 px-4 sm:px-6 py-10 max-w-3xl mx-auto w-full">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {t("title")}
        </h1>

        {noAccess ? (
          <p className="mt-4 text-base">
            {t("noAccess")}{" "}
            <Link href="/login" className="underline underline-offset-4">
              {t("login")}
            </Link>
          </p>
        ) : (
          <>
            <p className="mt-2 text-muted text-base leading-relaxed">
              {t("intro")}
            </p>
            {(error || (await searchParams).error) && (
              <p role="alert" className="mt-4 text-base font-semibold">
                {tc("error")}
              </p>
            )}
            {!error && (
              <>
                <h2 className="mt-8 text-xl font-bold">{t("waiting")}</h2>
                {waiting.length ? (
                  list(waiting)
                ) : (
                  <p className="mt-3 text-base">{t("empty")}</p>
                )}
                <h2 className="mt-10 text-xl font-bold">{t("published")}</h2>
                {published.length ? (
                  list(published)
                ) : (
                  <p className="mt-3 text-base">{t("publishedEmpty")}</p>
                )}
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
