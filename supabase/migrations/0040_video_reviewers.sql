-- A person from the project reviews #SmartMoveChallenge videos in the app
-- (/challenge/review) instead of in Supabase Studio, where every profile is
-- visible. Apply BEFORE deploying the code that goes with it.
--
-- Not a value of profiles.role: request_trainer_role() lets anybody change that.
-- Clients cannot read or write this table; add people in the SQL editor
-- (docs/mobile-release.md).
create table if not exists public.video_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.video_reviewers enable row level security;
revoke all on public.video_reviewers from anon, authenticated;

-- The two functions below are the only way in, and both check the caller.
-- They return no user_id, so a reviewer cannot tell whose video it is.
create or replace function public.videos_to_review()
returns table (id uuid, url text, caption text, created_at timestamptz, approved_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.video_reviewers r where r.user_id = auth.uid()) then
    raise exception 'not a video reviewer' using errcode = '42501';
  end if;
  return query
    select v.id, v.url, v.caption, v.created_at, v.approved_at
      from public.challenge_videos v
     where v.is_public
     -- Waiting ones first, then the latest published.
     order by v.approved_at desc nulls first, v.created_at;
end;
$$;

-- Approve publishes a waiting video. Hide takes a waiting or published one down
-- for good: the owner keeps it as a private one and cannot switch it back (no
-- UPDATE since 0038).
create or replace function public.review_video(p_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.video_reviewers r where r.user_id = auth.uid()) then
    raise exception 'not a video reviewer' using errcode = '42501';
  end if;
  update public.challenge_videos v
     set approved_at = case when p_approve then now() end,
         is_public = p_approve
   where v.id = p_id and v.is_public and (v.approved_at is null or not p_approve);
  -- Already hidden or gone. A repeated click with the same decision is fine.
  if not found and not exists (
    select 1 from public.challenge_videos v
     where v.id = p_id and v.is_public = p_approve and (v.approved_at is not null) = p_approve
  ) then
    raise exception 'video cannot be changed' using errcode = 'P0002';
  end if;
end;
$$;

-- anon by name: Supabase grants it EXECUTE on every new function.
revoke all on function public.videos_to_review() from public, anon;
revoke all on function public.review_video(uuid, boolean) from public, anon;
grant execute on function public.videos_to_review() to authenticated;
grant execute on function public.review_video(uuid, boolean) to authenticated;
