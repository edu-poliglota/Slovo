import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, buildOptions, buildSession, reviewKey, streak, progressStats, repeatedErrors } from '../src/srs.ts';
import { parseText, splitRussian } from '../src/importTable.ts';
import type { Review, Word } from '../src/types.ts';

const w = (i: number, list = 'L1', term = `слово${i}`, tr = `palavra${i}`): Word => ({ id: `w${i}`, list_id: list, term, term_notes: '', translation: tr, translation_notes: '', phrase: '', key: term, position: i });
const words = Array.from({ length: 12 }, (_, i) => w(i));
const now = new Date('2026-12-15T10:00:00');

test('palavras novas: no máximo maxNew, em russo → português', () => {
  const s = buildSession(words, new Map(), now, { size: 15, maxNew: 5 });
  assert.equal(s.length, 5);
  assert.ok(s.every((i) => i.kind === 'nova' && i.dir === 'ru_pt'));
  assert.equal(s[0].word.id, 'w0');
});

test('acertar sobe de caixa; errar volta para a 1 e fica para hoje', () => {
  let r = answer(undefined, 'w0', 'ru_pt', true, now);
  assert.equal(r.box, 1);
  assert.equal(new Date(r.due_at).getDate(), 16);
  r = answer(r, 'w0', 'ru_pt', true, now);
  assert.equal(r.box, 2);
  r = answer(r, 'w0', 'ru_pt', false, now);
  assert.equal(r.box, 1);
  assert.equal(r.wrong, 1);
  assert.equal(r.due_at, now.toISOString());
  const again = answer(r, 'w0', 'ru_pt', true, now, true);
  assert.equal(again.box, 1, 'segunda tentativa na sessão não sobe além da caixa 1');
});

test('erros vêm primeiro e o sentido inverso entra depois do primeiro acerto', () => {
  const m = new Map<string, Review>();
  const e = answer(undefined, 'w1', 'ru_pt', false, now);
  m.set(reviewKey('w1', 'ru_pt'), e);
  const ok = answer(undefined, 'w2', 'ru_pt', true, new Date('2026-12-10T10:00:00'));
  m.set(reviewKey('w2', 'ru_pt'), ok);
  const s = buildSession(words, m, now, { size: 15, maxNew: 5 });
  assert.equal(s[0].word.id, 'w1');
  assert.equal(s[0].kind, 'erro');
  const w2 = s.find((i) => i.word.id === 'w2')!;
  assert.ok(w2, 'w2 venceu (ru_pt) ou o inverso foi liberado');
  assert.equal(new Set(s.map((i) => i.word.id)).size, s.length, 'sem a mesma palavra duas vezes');
});

test('5 alternativas sem repetir, com a certa dentro', () => {
  const ws = [...words, w(20, 'L1', 'кот', 'palavra1')];
  const { options, correct } = buildOptions(ws[1], 'ru_pt', ws, () => 0.3);
  assert.equal(options.length, 5);
  assert.equal(options[correct], 'palavra1');
  assert.equal(new Set(options).size, 5);
  const inv = buildOptions(ws[1], 'pt_ru', ws, () => 0.3);
  assert.equal(inv.options[inv.correct], 'слово1');
});

test('poucas palavras: menos alternativas, sem quebrar', () => {
  const { options } = buildOptions(words[0], 'ru_pt', words.slice(0, 3));
  assert.equal(options.length, 3);
});

test('sequência de dias e estatísticas', () => {
  assert.equal(streak(['2026-12-13', '2026-12-14', '2026-12-15'], now), 3);
  assert.equal(streak(['2026-12-13', '2026-12-14'], now), 2);
  assert.equal(streak(['2026-12-12'], now), 0);
  const m = new Map<string, Review>();
  m.set(reviewKey('w0', 'ru_pt'), { ...answer(undefined, 'w0', 'ru_pt', true, now), box: 5, wrong: 2 });
  m.set(reviewKey('w0', 'pt_ru'), { ...answer(undefined, 'w0', 'pt_ru', true, now), box: 6, wrong: 1 });
  const st = progressStats(words, m);
  assert.equal(st.dominada, 1);
  assert.equal(st.nova, 11);
  assert.equal(repeatedErrors(words, m)[0].wrong, 3);
});

test('tabela colada vira palavras', () => {
  const t = parseText('Animais e cuidados\nRusso\tPortuguês\tFrase do vídeo\nживо́тное (ср) · gen. живо́тного\tanimal (declina como adjetivo)\tдома́шние живо́тные');
  assert.equal(t.title, 'Animais e cuidados');
  assert.equal(t.rows[0].term, 'живо́тное');
  assert.equal(t.rows[0].key, 'животное');
});

test('vírgula em expressão fica no texto; antes de gramática vira nota', () => {
  assert.deepEqual(splitRussian('Приве́т, дороги́е друзья́!'), { main: 'Приве́т, дороги́е друзья́!', notes: '' });
  assert.deepEqual(splitRussian('живо́тное, ср'), { main: 'живо́тное', notes: 'ср' });
  assert.deepEqual(parseText('Russo\tPortuguês\tTom\tFrase do vídeo\nПока́!\ttchau\tinformal\tНу, пока́!').rows[0]?.phrase, 'Ну, пока́!');
});
