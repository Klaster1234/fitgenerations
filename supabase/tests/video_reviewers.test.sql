-- Run on a local database only: supabase test db
begin;
select plan(21);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'reviewer@example.com');
insert into public.video_reviewers values ('00000000-0000-0000-0000-00000000000b');
insert into public.challenge_videos (id, user_id, url, is_public) values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'https://youtu.be/1', true),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'https://youtu.be/2', true),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'https://youtu.be/3', false);

set local role anon;
select throws_ok('select * from public.videos_to_review()', '42501', null, 'visitor without a session cannot list');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select throws_ok('select * from public.videos_to_review()', '42501', null, 'user cannot list');
select throws_ok($$select public.review_video('00000000-0000-0000-0000-000000000001', true)$$, '42501', null, 'user cannot approve');
select throws_ok($$select public.review_video('00000000-0000-0000-0000-000000000001', false)$$, '42501', null, 'user cannot hide');
select throws_ok($$insert into public.video_reviewers values (auth.uid())$$, '42501', null, 'user cannot add themselves');
select throws_ok('select * from public.video_reviewers', '42501', null, 'user cannot see who reviews');
select public.request_trainer_role();
select throws_ok('select * from public.videos_to_review()', '42501', null, 'trainer cannot list');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select results_eq('select url from public.videos_to_review()', array['https://youtu.be/1', 'https://youtu.be/2'], 'reviewer sees waiting public videos only');
select is((select count(*) from public.profiles where id <> auth.uid()), 0::bigint, 'reviewer sees no other profile');
select is((select count(*) from public.challenge_videos), 0::bigint, 'reviewer cannot read waiting videos past the function');
select public.review_video('00000000-0000-0000-0000-000000000001', true);
select public.review_video('00000000-0000-0000-0000-000000000002', false);
select throws_ok($$select public.review_video('00000000-0000-0000-0000-000000000003', true)$$, 'P0002', null, 'private video cannot be published');
select results_eq('select url, approved_at is not null from public.videos_to_review()', $$values ('https://youtu.be/1', true)$$, 'only the approved video stays on the page, as published');
select results_eq('select url from public.challenge_videos', array['https://youtu.be/1'], 'only the approved video is public');
select lives_ok($$select public.review_video('00000000-0000-0000-0000-000000000001', true)$$, 'the same decision twice is fine');
select is((select count(*) from public.challenge_videos), 1::bigint, 'and it stays public');
select lives_ok($$select public.review_video('00000000-0000-0000-0000-000000000001', false)$$, 'reviewer hides a published video');
select is_empty('select url from public.challenge_videos', 'hidden video is no longer public');
select is_empty('select * from public.videos_to_review()', 'hidden video is neither published nor waiting');
select throws_ok($$select public.review_video('00000000-0000-0000-0000-000000000001', true)$$, 'P0002', null, 'hidden video cannot be published again');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select is((select count(*) from public.challenge_videos), 3::bigint, 'the owner still has all their videos');

reset role;
select is((select is_public from public.challenge_videos where url = 'https://youtu.be/3'), false, 'private video stays private');

select * from finish();
rollback;
