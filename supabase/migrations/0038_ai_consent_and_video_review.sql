-- Store requirements (D2.1). Apply BEFORE deploying the code that goes with it.
--
-- 1. AI consent. NULL = not asked yet, false = declined. Without `true` the
--    profile is never sent to the AI provider and the plan comes from
--    baseline-plan.ts.
alter table public.profiles add column if not exists ai_consent boolean;
alter table public.profiles add column if not exists ai_consent_at timestamptz;

-- 2. #SmartMoveChallenge: a video is public only after the project team sets
--    approved_at (Supabase Studio). Users cannot set it, and cannot swap the
--    link of an approved video: they may insert and delete, not update.
alter table public.challenge_videos add column if not exists approved_at timestamptz;

revoke insert, update on public.challenge_videos from anon, authenticated;
grant insert (user_id, url, caption, is_public, country)
  on public.challenge_videos to authenticated;

drop policy if exists "challenge_videos_public_select" on public.challenge_videos;
create policy "challenge_videos_public_select"
  on public.challenge_videos for select
  to authenticated
  using (is_public and approved_at is not null);
