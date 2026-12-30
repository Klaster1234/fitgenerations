-- Smart TrAIner moved to the shared Klaster database on 2026-12-30, into the fgst schema.
-- Every earlier migration still says public.*: read it as fgst.*. Already applied.
create trigger fgst_konto after insert on auth.users for each row when (new.is_anonymous or new.raw_user_meta_data->>'app' = 'fgst') execute function fgst.handle_new_user();
-- konto wspólne z inną aplikacją: znika tylko to, co należy do FGST
create or replace function fgst.delete_my_account() returns void language plpgsql security definer set search_path to 'fgst' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if exists (select 1 from public.user_credits where user_id=v_uid) or exists (select 1 from ster.profiles where id=v_uid) then
    delete from fgst.daily_plans where user_id=v_uid; delete from fgst.activity_logs where user_id=v_uid; delete from fgst.user_badges where user_id=v_uid;
    delete from fgst.challenge_videos where user_id=v_uid; delete from fgst.groups where owner_id=v_uid; delete from fgst.video_reviewers where user_id=v_uid; delete from fgst.profiles where id=v_uid;
  else delete from auth.users where id=v_uid; end if;
end $$;
-- rejestracja: czy adres ma już konto w którejkolwiek aplikacji; tylko dla serwera FGST
create function fgst.email_taken(p_email text) returns boolean language sql stable security definer set search_path to '' as $$ select exists (select 1 from auth.users where email = lower(btrim(p_email))) $$;
revoke all on function fgst.email_taken(text) from public, anon, authenticated; grant execute on function fgst.email_taken(text) to service_role;
