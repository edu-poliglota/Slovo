// Slovo — repetição em caixas (sistema de Leitner simplificado).
// Cada palavra tem duas "cartas": russo → português (ru_pt) e português → russo (pt_ru).
import { findInPhrase, plainKey } from './importTable.ts';
import { decodePhrase } from './phrase.ts';
import type { Direction, Review, Word } from './types.ts';

const DAY = 86400000;
/** Dias até a próxima revisão depois de acertar e ir para a caixa N. */
export const INTERVAL_DAYS: Record<number, number> = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 15, 6: 30 };
export const MAX_BOX = 6;
/** Caixa a partir da qual a carta conta como dominada. */
export const MASTERED_BOX = 5;

export const reviewKey = (wordId: string, dir: Direction) => `${wordId}:${dir}`;

/** Palavra que pode aparecer no app: não excluída, com russo e com tradução. */
export const usable = (w: Word) => !w.deleted_at && !!w.term?.trim() && !!w.translation?.trim();

/** Fim do dia local de `now` (o que vence hoje entra na sessão de hoje). */
export function endOfDay(now: Date): number {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Quanto cada intervalo pode variar para as revisões não vencerem todas no mesmo dia (±15%). */
export const JITTER = 0.15;

/** Caixa depois de um erro: desce 2 (caixa 6 → 4); quem estava na 1 ou na 2 volta para a 1. */
export const boxAfterWrong = (box: number) => Math.max(1, box - 2);

/** Dias até a próxima revisão na caixa `box`, variando ±15% a partir da caixa 2 (arredondado, mínimo 1). */
export function intervalDays(box: number, rnd: () => number = Math.random): number {
  const days = INTERVAL_DAYS[box];
  if (box < 2) return days;
  return Math.max(1, Math.round(days * (1 - JITTER + rnd() * 2 * JITTER)));
}

/**
 * Registra uma resposta.
 * - Acertou: sobe uma caixa e volta em INTERVAL_DAYS (±15%).
 * - Errou: desce 2 caixas (mínimo 1) e fica para hoje mesmo.
 * - `retry` = segunda tentativa na mesma sessão depois de errar: acertar mantém a caixa atual e volta amanhã.
 */
export function answer(prev: Review | undefined, wordId: string, dir: Direction, correct: boolean, now = new Date(), retry = false, rnd: () => number = Math.random): Review {
  const base: Review = prev ?? {
    word_id: wordId, direction: dir, box: 0, due_at: now.toISOString(),
    correct: 0, wrong: 0, last_answer_at: null, last_wrong_at: null,
  };
  const iso = now.toISOString();
  if (!correct) {
    return { ...base, box: boxAfterWrong(base.box), due_at: iso, wrong: base.wrong + 1, last_answer_at: iso, last_wrong_at: iso };
  }
  const box = retry ? Math.max(1, base.box) : Math.min(MAX_BOX, base.box + 1);
  const days = retry ? 1 : intervalDays(box, rnd);
  const due = new Date(now.getTime() + days * DAY);
  return { ...base, box, due_at: due.toISOString(), correct: base.correct + 1, last_answer_at: iso };
}

/** A última resposta desta carta foi um erro (ainda não corrigido). */
export const lastWasWrong = (r: Review) => !!r.last_wrong_at && r.last_wrong_at === r.last_answer_at;

export type ItemKind = 'erro' | 'revisao' | 'nova';
export interface SessionItem {
  word: Word;
  dir: Direction;
  kind: ItemKind;
}

export interface SessionOptions {
  size: number;
  maxNew: number;
  /** Só estas listas (vazio = todas). */
  listIds?: string[];
}

/** Monta a sessão: primeiro o que foi errado, depois o que venceu, depois palavras novas. */
export function buildSession(words: Word[], reviews: Map<string, Review>, now = new Date(), opt: SessionOptions): SessionItem[] {
  const limit = endOfDay(now);
  const pool = words.filter((w) => usable(w) && (!opt.listIds?.length || opt.listIds.includes(w.list_id)));
  const errs: (SessionItem & { t: number })[] = [];
  const due: (SessionItem & { t: number })[] = [];
  const fresh: SessionItem[] = [];
  for (const w of pool) {
    const a = reviews.get(reviewKey(w.id, 'ru_pt'));
    const b = reviews.get(reviewKey(w.id, 'pt_ru'));
    if (!a || a.box === 0) {
      fresh.push({ word: w, dir: 'ru_pt', kind: 'nova' });
      continue;
    }
    for (const [dir, r] of [['ru_pt', a], ['pt_ru', b]] as const) {
      if (!r || r.box === 0) {
        // O sentido inverso entra depois do primeiro acerto em russo → português.
        if (dir === 'pt_ru' && a.correct > 0) due.push({ word: w, dir, kind: 'revisao', t: Date.parse(a.last_answer_at ?? a.due_at) });
        continue;
      }
      const t = Date.parse(r.due_at);
      if (t > limit) continue;
      if (lastWasWrong(r)) errs.push({ word: w, dir, kind: 'erro', t });
      else due.push({ word: w, dir, kind: 'revisao', t });
    }
  }
  errs.sort((x, y) => x.t - y.t);
  due.sort((x, y) => x.t - y.t);
  fresh.sort((x, y) => x.word.position - y.word.position);
  const out: SessionItem[] = [];
  const seen = new Set<string>();
  const push = (it: SessionItem) => {
    // Os dois sentidos da mesma palavra não vêm na mesma sessão.
    if (out.length >= opt.size || seen.has(it.word.id)) return;
    seen.add(it.word.id);
    out.push({ word: it.word, dir: it.dir, kind: it.kind });
  };
  errs.forEach(push);
  due.forEach(push);
  fresh.slice(0, opt.maxNew).forEach(push);
  return interleave(out);
}

/** Espalha os tipos para não ficar uma sequência longa só de erros. */
function interleave(items: SessionItem[]): SessionItem[] {
  const groups = [items.filter((i) => i.kind === 'erro'), items.filter((i) => i.kind === 'revisao'), items.filter((i) => i.kind === 'nova')];
  const out: SessionItem[] = [];
  while (groups.some((g) => g.length)) for (const g of groups) if (g.length) out.push(g.shift()!);
  return out;
}

export function sessionCounts(items: SessionItem[]) {
  return {
    total: items.length,
    erro: items.filter((i) => i.kind === 'erro').length,
    revisao: items.filter((i) => i.kind === 'revisao').length,
    nova: items.filter((i) => i.kind === 'nova').length,
  };
}

/** Texto mostrado como resposta (e nas alternativas) em cada sentido. */
export const answerText = (w: Word, dir: Direction) => (dir === 'ru_pt' ? w.translation : w.term);
export const promptText = (w: Word, dir: Direction) => (dir === 'ru_pt' ? w.term : w.translation);

const norm = (s: string) => plainKey(s);

/**
 * 5 alternativas (ou menos, se não houver palavras suficientes): a certa + 4 da mesma lista,
 * de preferência com tamanho parecido. Sem repetir textos iguais.
 */
export function buildOptions(word: Word, dir: Direction, all: Word[], rnd: () => number = Math.random, n = 5): { options: string[]; correct: number } {
  const right = answerText(word, dir);
  const used = new Set([norm(right)]);
  const pick = (cands: Word[]) => {
    const out: string[] = [];
    const scored = cands
      .map((w) => ({ t: answerText(w, dir), s: Math.abs(answerText(w, dir).length - right.length) + rnd() * 4 }))
      .sort((a, b) => a.s - b.s);
    for (const c of scored) {
      if (out.length >= n - 1) break;
      const k = norm(c.t);
      if (!c.t || used.has(k)) continue;
      used.add(k);
      out.push(c.t);
    }
    return out;
  };
  const alive = all.filter((w) => usable(w) && w.id !== word.id);
  let wrong = pick(alive.filter((w) => w.list_id === word.list_id));
  if (wrong.length < n - 1) wrong = wrong.concat(pick(alive.filter((w) => w.list_id !== word.list_id))).slice(0, n - 1);
  const options = shuffle([right, ...wrong], rnd);
  return { options, correct: options.indexOf(right) };
}

export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type WordState = 'dominada' | 'aprendendo' | 'nova';
export function wordState(w: Word, reviews: Map<string, Review>): WordState {
  const a = reviews.get(reviewKey(w.id, 'ru_pt'));
  const b = reviews.get(reviewKey(w.id, 'pt_ru'));
  if ((a?.box ?? 0) >= MASTERED_BOX && (b?.box ?? 0) >= MASTERED_BOX) return 'dominada';
  if ((a?.box ?? 0) > 0 || (b?.box ?? 0) > 0) return 'aprendendo';
  return 'nova';
}

export function progressStats(words: Word[], reviews: Map<string, Review>) {
  const alive = words.filter(usable);
  const res = { dominada: 0, aprendendo: 0, nova: 0, total: alive.length };
  for (const w of alive) res[wordState(w, reviews)]++;
  return res;
}

/** Palavras com 3 erros ou mais (somando os dois sentidos), mais erradas primeiro. */
export function repeatedErrors(words: Word[], reviews: Map<string, Review>, min = 3) {
  return words
    .filter(usable)
    .map((w) => ({ word: w, wrong: (reviews.get(reviewKey(w.id, 'ru_pt'))?.wrong ?? 0) + (reviews.get(reviewKey(w.id, 'pt_ru'))?.wrong ?? 0) }))
    .filter((x) => x.wrong >= min)
    .sort((a, b) => b.wrong - a.wrong);
}

/** Dias seguidos estudando, contando hoje ou ontem como último dia. */
export function streak(days: string[], now = new Date()): number {
  const set = new Set(days);
  const d = new Date(now);
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Quantas perguntas estariam esperando num dia (para o texto do lembrete). */
export function dueCountOn(date: Date, words: Word[], reviews: Map<string, Review>, opt: SessionOptions): number {
  return buildSession(words, reviews, date, opt).length;
}

// ---------- Complete a frase (lacuna) ----------

/** Caixa a partir da qual a pergunta pode virar "complete a frase". */
export const CLOZE_MIN_BOX = 4;
/** Chance de virar lacuna quando a palavra já está firme (mais ou menos 1 vez em 3). */
export const CLOZE_RATE = 1 / 3;

export interface Cloze {
  before: string;
  after: string;
  /** A forma que está na frase (ex.: кле́тке). */
  answer: string;
  options: string[];
  correct: number;
}

const oneWord = (t: string) => !!t && !/[\s/]/.test(t.trim());
const capFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Forma da palavra como aparece na sua frase, ou null se não achar. */
function formInPhrase(w: Word): string | null {
  const text = decodePhrase(w.phrase).text;
  if (!oneWord(w.term) || !text) return null;
  const h = findInPhrase(w.term, text);
  return h ? text.slice(h.start, h.end) : null;
}

/**
 * Monta a lacuna: a frase do vídeo sem a palavra e 5 formas para escolher —
 * a certa, a forma de dicionário da própria palavra (se for diferente) e formas
 * tiradas das frases de outras palavras (completando com a forma de dicionário delas).
 * Devolve null quando não dá (palavra não achada na frase, expressão, poucas alternativas).
 */
export function buildCloze(word: Word, all: Word[], rnd: () => number = Math.random, n = 5): Cloze | null {
  const phrase = decodePhrase(word.phrase).text;
  if (!oneWord(word.term) || !phrase) return null;
  const h = findInPhrase(word.term, phrase);
  if (!h) return null;
  const answer = phrase.slice(h.start, h.end);
  const upper = answer.charAt(0) !== answer.charAt(0).toLowerCase();
  const fit = (t: string) => (upper ? capFirst(t) : t.toLowerCase());
  const used = new Set([norm(answer)]);
  const wrong: string[] = [];
  const add = (t: string | null) => {
    if (!t || wrong.length >= n - 1) return;
    const k = norm(t);
    if (!k || used.has(k)) return;
    used.add(k);
    wrong.push(fit(t));
  };
  add(word.term);
  const others = shuffle(all.filter((w) => usable(w) && w.id !== word.id), rnd)
    .sort((a, b) => Number(b.list_id === word.list_id) - Number(a.list_id === word.list_id));
  others.forEach((w) => add(formInPhrase(w)));
  others.forEach((w) => add(oneWord(w.term) ? w.term : null));
  if (wrong.length < 3) return null;
  const options = shuffle([answer, ...wrong], rnd);
  return { before: phrase.slice(0, h.start), after: phrase.slice(h.end), answer, options, correct: options.indexOf(answer) };
}

/** Decide se esta pergunta vira lacuna (palavra firme, sem ser a segunda tentativa) e monta. */
export function clozeFor(word: Word, review: Review | undefined, all: Word[], retry = false, rnd: () => number = Math.random): Cloze | null {
  if (retry || (review?.box ?? 0) < CLOZE_MIN_BOX || rnd() >= CLOZE_RATE) return null;
  return buildCloze(word, all, rnd);
}
