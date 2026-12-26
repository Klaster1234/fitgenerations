import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync('supabase/migrations/0041_exercise_guides.sql', 'utf8');
type Card = { slug: string; category: string; video_url?: string | null; [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const cards: Card[] = JSON.parse(sql.split('$json$')[1]);
const langs = ['pl', 'en', 'it', 'uk'];
const football = cards.filter((c) => c.category.startsWith('football'));
const general = cards.filter((c) => !c.category.startsWith('football'));

const banned: Record<string, RegExp> = {
  stars: /messi|ronaldo|cruyff|cruijff|maradona|neymar|pel[eé]\b|zidane|lewandowski|iniesta|beckham|mbapp|месс|роналд|кройф|марадон|неймар/i,
  pl: /ten ćwiczenie|jednego stopy|jard|rzut tęczowy|zwód tyłem|kiwn|z obu nóg|u twoich stóp|podwójny(m)? doty|co jest istotne|sznurówk|rozglądnij/i,
  en: /\byards?\b/i,
  it: /\biarde?\b/i,
  uk: /ярд|дощовий удар|відволікання|Ten |вкидання|(?<![а-яіїєґ])лов(ом|у)?(?![а-яіїєґ])/i,
};

describe('exercise content (migration 0041)', () => {
  it('covers 54 football and 39 general cards', () => {
    expect(football).toHaveLength(54);
    expect(general).toHaveLength(39);
    expect(new Set(cards.map((c) => c.slug)).size).toBe(93);
  });

  it('has every field in four languages', () => {
    const missing: string[] = [];
    const need = (ok: unknown, what: string) => { if (!ok) missing.push(what); };
    for (const c of cards) {
      const isFootball = c.category.startsWith('football');
      for (const l of langs) {
        for (const k of ['mistake', 'safety', 'easier', ...(isFootball ? ['harder'] : [])]) need(c.guide?.[l]?.[k]?.trim(), `${c.slug} ${l} ${k}`);
        if (!isFootball) continue;
        need(/^.+: .+\n1\. /.test(c.description?.[l] ?? ''), `${c.slug} ${l} steps`);
        need(c.why_matters?.[l]?.trim(), `${c.slug} ${l} why`);
        need(c.key_focus?.[l]?.length === 3, `${c.slug} ${l} focus`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('has no star names or known calques', () => {
    const hits: string[] = [];
    for (const c of cards) {
      for (const l of langs) {
        const text = JSON.stringify([c.name?.[l], c.description?.[l], c.why_matters?.[l], c.key_focus?.[l], c.guide?.[l]]);
        for (const re of [banned.stars, banned[l]]) if (re.test(text)) hits.push(`${c.slug} ${l} ${text.match(re)![0]}`);
        // a Latin letter glued to a Cyrillic one is a typo
        if (l === 'uk' && /[a-z][а-яіїєґ]|[а-яіїєґ][a-z]/i.test(text)) hits.push(`${c.slug} mixed script`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('keeps the safety fixes from the review', () => {
    const card = (slug: string) => cards.find((c) => c.slug === slug)!;
    const head = { pl: /głow/i, en: /head/i, it: /testa/i, uk: /голов/i } as Record<string, RegExp>;
    const bones = /osteopor|остеопор/i;
    for (const l of langs) {
      for (const s of ['freestyle-juggling-comp', 'juggling-progression']) expect(card(s).guide[l].harder).not.toMatch(head[l]);
      for (const s of ['headers-pair-exchange', 'gk-low-dive-save', 'gk-recovery-save', 'pilates-hundred', 'seated-forward-fold']) {
        expect(card(s).guide[l].safety).toMatch(bones);
      }
    }
    expect(card('three-on-three').video_url).toBeNull();
  });

  it('tells what to do after a blow to the head on cards with that risk', () => {
    const doctor: Record<string, RegExp> = { pl: /uderzeniu w głowę.*lekarz/, en: /blow to the head.*doctor/, it: /colpo alla testa.*medico/, uk: /удару по голові.*лікар/ };
    for (const slug of ['headers-pair-exchange', 'gk-1v1-closing-down', 'gk-high-catch', 'gk-cross-claiming']) {
      const card = cards.find((c) => c.slug === slug)!;
      for (const l of langs) {
        expect(card.guide[l].safety, `${slug} ${l}`).toMatch(doctor[l]);
        expect(card.guide[l].safety, `${slug} ${l}`).toContain('112');
      }
    }
  });

  it('uses well-formed YouTube links', () => {
    for (const c of cards) if (c.video_url) expect(c.video_url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
  });
});
