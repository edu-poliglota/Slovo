import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, intervalDays, boxAfterWrong, buildCloze, clozeFor, buildOptions, buildSession, reviewKey, streak, progressStats, repeatedErrors } from '../src/srs.ts';
import { parseText, splitRussian } from '../src/importTable.ts';
import { decodePhrase, encodePhrase, levelOf, videoKey } from '../src/phrase.ts';
import { separateReviews, toSeparate } from '../src/separate.ts';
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

test('acertar sobe de caixa; errar na caixa 2 volta para a 1 e fica para hoje', () => {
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
  assert.equal(again.box, 1, 'segunda tentativa na sessão não sobe de caixa');
});

const at = (box: number): Review => ({ word_id: 'w0', direction: 'ru_pt', box, due_at: now.toISOString(), correct: box, wrong: 0, last_answer_at: '2026-11-01T10:00:00.000Z', last_wrong_at: null });

test('errar desce 2 caixas: 6 → 4, 5 → 3, 3 → 1, 2 → 1, 1 → 1', () => {
  assert.deepEqual([6, 5, 4, 3, 2, 1, 0].map(boxAfterWrong), [4, 3, 2, 1, 1, 1, 1]);
  const r = answer(at(6), 'w0', 'ru_pt', false, now);
  assert.equal(r.box, 4);
  assert.equal(r.due_at, now.toISOString(), 'fica para hoje');
  const again = answer(r, 'w0', 'ru_pt', true, now, true);
  assert.equal(again.box, 4, 'acertar na segunda tentativa mantém a caixa 4');
  assert.equal(new Date(again.due_at).getDate(), 16, 'e volta amanhã');
});

test('palavra da caixa alta errada vem como erro na sessão seguinte', () => {
  const m = new Map<string, Review>([[reviewKey('w3', 'ru_pt'), answer(at(6), 'w3', 'ru_pt', false, now)]]);
  const s = buildSession(words, m, now, { size: 15, maxNew: 0 });
  assert.equal(s[0].word.id, 'w3');
  assert.equal(s[0].kind, 'erro');
  const fixed = new Map<string, Review>([[reviewKey('w3', 'ru_pt'), answer(m.get(reviewKey('w3', 'ru_pt')), 'w3', 'ru_pt', true, now, true)]]);
  assert.ok(!buildSession(words, fixed, now, { size: 15, maxNew: 0 }).some((i) => i.dir === 'ru_pt'), 'corrigida, só volta amanhã');
});

test('intervalos variam ±15% (7 dias vira 6 a 8), caixa 1 sempre 1 dia', () => {
  assert.equal(intervalDays(4, () => 0), 6);
  assert.equal(intervalDays(4, () => 0.5), 7);
  assert.equal(intervalDays(4, () => 0.999), 8);
  assert.equal(intervalDays(6, () => 0), 26);
  assert.equal(intervalDays(6, () => 0.999), 34);
  assert.equal(intervalDays(1, () => 0), 1);
  const r = answer(at(3), 'w0', 'ru_pt', true, now, false, () => 0);
  assert.equal(r.box, 4);
  assert.equal(new Date(r.due_at).getDate(), 21, '15/12 + 6 dias');
  const spread = new Set(Array.from({ length: 200 }, () => intervalDays(5)));
  assert.ok(spread.size >= 4, 'as revisões se espalham por vários dias');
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

const pw = (i: number, term: string, tr: string, phrase: string, list = 'L1'): Word => ({ ...w(i, list, term, tr), phrase });
const animals = [
  pw(1, 'кле́тка', 'gaiola', 'пти́ца в кле́тке'),
  pw(2, 'оше́йник', 'coleira', 'но́вый оше́йник для соба́ки'),
  pw(3, 'ветерина́р', 'veterinário', 'к ветерина́ру'),
  pw(4, 'живо́тное', 'animal', 'дома́шние живо́тные'),
  pw(5, 'корм', 'ração', 'сухо́й корм'),
  pw(6, 'привыка́ть / привы́кнуть', 'acostumar-se', 'привыка́ть к шу́му'),
];

test('lacuna: frase sem a palavra e 5 formas, com a forma da própria palavra', () => {
  const z = buildCloze(animals[0], animals, () => 0.4)!;
  assert.equal(z.before, 'пти́ца в ');
  assert.equal(z.after, '');
  assert.equal(z.answer, 'кле́тке');
  assert.equal(z.options.length, 5);
  assert.equal(z.options[z.correct], 'кле́тке');
  assert.ok(z.options.includes('кле́тка'), 'forma de dicionário entra como alternativa');
  assert.ok(z.options.includes('ветерина́ру') || z.options.includes('живо́тные'), 'formas de outras frases');
  assert.equal(new Set(z.options).size, 5);
});

test('lacuna: maiúscula no começo da frase vale para todas as alternativas', () => {
  const ws = [...animals, pw(7, 'ко́шка', 'gata', 'Ко́шка спит на дива́не.')];
  const z = buildCloze(ws[6], ws, () => 0.4)!;
  assert.equal(z.answer, 'Ко́шка');
  assert.equal(z.after, ' спит на дива́не.');
  assert.ok(z.options.every((o) => o[0] === o[0].toUpperCase()));
});

test('lacuna: só para palavras firmes e nunca para expressões ou sem frase', () => {
  assert.equal(buildCloze(animals[5], animals), null, 'expressão com /');
  assert.equal(buildCloze({ ...animals[0], phrase: '' }, animals), null);
  assert.equal(buildCloze(animals[0], animals.slice(0, 2)), null, 'poucas alternativas');
  const r = (box: number): Review => ({ ...at(box), word_id: 'w1' });
  assert.equal(clozeFor(animals[0], r(3), animals, false, () => 0), null, 'caixa 3 ainda não');
  assert.ok(clozeFor(animals[0], r(4), animals, false, () => 0), 'caixa 4 sim');
  assert.equal(clozeFor(animals[0], r(6), animals, true, () => 0), null, 'segunda tentativa: pergunta comum');
  assert.equal(clozeFor(animals[0], r(6), animals, false, () => 0.9), null, 'só 1 vez em 3');
});

test('frase do vídeo com tempo e exemplos: lê, grava e a lacuna usa só a frase', () => {
  const raw = encodePhrase({ time: 42, text: 'Да́ша — моя́ лу́чшая подру́га.', examples: [{ ru: 'У меня́ мно́го подру́г.', pt: 'Tenho muitas amigas.' }] });
  assert.equal(raw, '[0:42] Да́ша — моя́ лу́чшая подру́га.\nУ меня́ мно́го подру́г. | Tenho muitas amigas.');
  assert.deepEqual(decodePhrase(raw).examples, [{ ru: 'У меня́ мно́го подру́г.', pt: 'Tenho muitas amigas.' }]);
  assert.equal(decodePhrase('пти́ца в кле́тке').time, null);
  assert.equal(levelOf('ж · nível 1'), 1);
  assert.equal(videoKey('Как мы учились 2'), 'как мы учились');
  const ws = animals.map((x) => (x.id === 'w1' ? { ...x, phrase: '[1:05] Пти́ца в кле́тке.\nКот в кле́тке. | O gato está na gaiola.' } : x));
  const z = buildCloze(ws[0], ws, () => 0.4)!;
  assert.equal(z.before, 'Пти́ца в ');
  assert.equal(z.after, '.');
});

test('palavra sem tradução não entra na sessão nem nas alternativas', () => {
  const ws = [w(0), { ...w(1), translation: '  ' }, { ...w(2), term: '' }, w(3), w(4), w(5), w(6)];
  const s = buildSession(ws, new Map(), now, { size: 15, maxNew: 10 });
  assert.deepEqual(s.map((i) => i.word.id).sort(), ['w0', 'w3', 'w4', 'w5', 'w6']);
  const { options } = buildOptions(ws[0], 'ru_pt', ws, () => 0.3);
  assert.ok(!options.includes('  ') && !options.includes(''));
  assert.equal(progressStats(ws, new Map()).total, 5);
});

test('separar: conheço vai para a caixa 4 nos dois sentidos; não conheço continua nova', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  const ws = [w(1, 'L1', 'кот', 'gato'), w(2, 'L1', 'пёс', 'cão'), w(3, 'L1', 'дом', 'casa')];
  const known = separateReviews('w1', true, now, () => 0.5);
  assert.deepEqual(known.map((r) => [r.direction, r.box]), [['ru_pt', 4], ['pt_ru', 4]]);
  assert.equal(Date.parse(known[0].due_at) - now.getTime(), 7 * 86400000);
  const unknown = separateReviews('w2', false, now);
  const reviews = new Map([...known, ...unknown].map((r) => [reviewKey(r.word_id, r.direction), r]));
  assert.deepEqual(toSeparate(ws, reviews).map((w) => w.id), ['w3']);
  // Estudo igual: a "não conheço" entra como nova; a "conheço" só volta quando vencer.
  const s = buildSession(ws, reviews, now, { size: 10, maxNew: 5 });
  assert.deepEqual(s.map((i) => [i.word.id, i.kind]).sort(), [['w2', 'nova'], ['w3', 'nova']]);
  const later = buildSession(ws, reviews, new Date(now.getTime() + 8 * 86400000), { size: 10, maxNew: 5 });
  assert.ok(later.some((i) => i.word.id === 'w1' && i.kind === 'revisao'));
});

test('tabela em alemão ou inglês: cabeçalho reconhecido e palavras lidas', () => {
  const de = parseText('Tiere\nAlemão\tPortuguês\tFrase\nder Hund\tcachorro\tDer Hund schläft.\ndie Katze\tgato\t');
  assert.deepEqual(de.rows.map((r) => [r.term, r.translation, r.problems.length]), [['der Hund', 'cachorro', 0], ['die Katze', 'gato', 0]]);
  const en = parseText('Animals\nInglês\tPortuguês\ndog\tcachorro');
  assert.deepEqual(en.rows.map((r) => [r.term, r.translation]), [['dog', 'cachorro']]);
});
