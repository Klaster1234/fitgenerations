-- Wording fixes found in the 23.11.2026 app test (FGST), before the office
-- test with 10 testers (4.12.2026). Append-only, idempotent: every statement
-- only touches rows that still contain the old text.
--
-- PL: machine-translation calques ("Rzut tęczowy" = rainbow flick, "Zwód tyłem"
-- / "kiwnięcie piłki tyłem" = drag back, "podwójny dotyk" = double touch),
-- "jednego stopy" (wrong gender) and the frequent "Ten ćwiczenie" (wrong
-- gender, should be "To ćwiczenie").
-- UK: drag back was translated as "відволікання" (= distracting), which
-- changes the meaning; the move is "відтягування м'яча назад".

create or replace function pg_temp.fix_text(col text, lang text, old_text text, new_text text, only_slug text default null)
returns void
language plpgsql
as $$
begin
  execute format(
    'update public.exercises
        set %1$I = jsonb_set(%1$I, array[%2$L], to_jsonb(replace(%1$I ->> %2$L, %3$L, %4$L)))
      where %1$I ? %2$L
        and position(%3$L in (%1$I ->> %2$L)) > 0
        and (%5$L::text is null or slug = %5$L)',
    col, lang, old_text, new_text, only_slug);
end;
$$;

-- ---------------------------------------------------------------- PL, global
select pg_temp.fix_text(c, 'pl', 'Ten ćwiczenie', 'To ćwiczenie')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;

-- ------------------------------------------------------ PL, rainbow-flick
update public.exercises set name = jsonb_set(name, '{pl}', '"Tęczówka (rainbow flick)"'::jsonb)
  where slug = 'rainbow-flick' and name ->> 'pl' = 'Rzut tęczowy';
select pg_temp.fix_text(c, 'pl', 'Rzut tęczowy to', 'Tęczówka to', 'rainbow-flick')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'wykonać rzut tęczowy', 'wykonać tęczówkę', 'rainbow-flick')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'rzut tęczowy', 'tęczówka', 'rainbow-flick')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;

-- ---------------------------------------------------------- PL, drag-back
update public.exercises set name = jsonb_set(name, '{pl}', '"Cofnięcie piłki podeszwą"'::jsonb)
  where slug = 'drag-back' and name ->> 'pl' = 'Zwód tyłem';
select pg_temp.fix_text(c, 'pl', 'poprzez kiwnięcie piłki tyłem', 'cofnięciem piłki podeszwą', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'Użyj podeszwy jednego stopy, aby kiwnąć piłkę tyłem', 'Podeszwą jednej stopy cofnij piłkę do siebie', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'Gdy kiwasz piłkę', 'Gdy cofasz piłkę', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'u twoich stóp', 'u stóp', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'Zwód tyłem jest podstawowym ruchem', 'Cofnięcie piłki podeszwą to podstawowy ruch', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'opanowało ten zwód', 'opanowało ten ruch', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'Ćwicząc zwód tyłem', 'Ćwicząc ten ruch', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'Ćwicząc zwod tyłem', 'Ćwicząc ten ruch', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'wykonywania zwodu tyłem', 'cofania piłki podeszwą', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'opanować ten zwód', 'opanować ten ruch', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;

-- ----------------------------------------------- PL, scissors-double-touch
update public.exercises set name = jsonb_set(name, '{pl}', '"Nożyce z dwoma dotknięciami"'::jsonb)
  where slug = 'scissors-double-touch' and name ->> 'pl' = 'Nożyce z podwójnym dotykiem';
select pg_temp.fix_text(c, 'pl', 'ruch nożycami z podwójnym dotykiem', 'nożyce z dwoma dotknięciami piłki', 'scissors-double-touch')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'Ruch nożycami z podwójnym dotykiem to', 'Nożyce z dwoma dotknięciami to', 'scissors-double-touch')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'wykonaj drugi dotyk', 'dotknij piłki drugi raz', 'scissors-double-touch')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'pl', 'Ćwicz z obu nóg', 'Ćwicz obiema nogami', 'scissors-double-touch')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;

-- ---------------------------------------------------------- UK, drag-back
update public.exercises set name = jsonb_set(name, '{uk}', to_jsonb('Відтягування м''яча назад'::text))
  where slug = 'drag-back' and name ->> 'uk' = 'Відволікання назад';
select pg_temp.fix_text(c, 'uk', 'відволіканням м''яча назад', 'відтягуванням м''яча назад', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'uk', 'відволікти м''яч назад', 'відтягнути м''яч назад', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'uk', 'відволікаєте м''яч', 'відтягуєте м''яч', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'uk', 'Відволікання назад', 'Відтягування м''яча назад', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
select pg_temp.fix_text(c, 'uk', 'відволікання назад', 'відтягування м''яча назад', 'drag-back')
  from unnest(array['description', 'why_matters', 'pro_tip']) as c;
