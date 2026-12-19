// Separar "conheço / não conheço" antes de estudar (aba Progresso).
// Só muda onde a palavra começa; o estudo continua com as 5 alternativas nos dois sentidos.
import { intervalDays, reviewKey, usable } from './srs.ts';
import type { Direction, Review, Word } from './types.ts';

const DAY = 86400000;
/** Caixa em que começa a palavra que você já conhece (volta em ~7 dias para confirmar). */
export const KNOWN_BOX = 4;

/** Palavras ainda não separadas nem estudadas: sem revisão nos dois sentidos. */
export function toSeparate(words: Word[], reviews: Map<string, Review>): Word[] {
  return words
    .filter((w) => usable(w) && !reviews.has(reviewKey(w.id, 'ru_pt')) && !reviews.has(reviewKey(w.id, 'pt_ru')))
    .sort((a, b) => a.position - b.position);
}

/**
 * Revisões das duas cartas da palavra separada.
 * - Conheço: caixa 4, volta em ~7 dias (±15%). Errou lá? Desce 2 caixas, como sempre.
 * - Não conheço: caixa 0 = nova; entra no estudo como qualquer palavra nova.
 */
export function separateReviews(wordId: string, known: boolean, now = new Date(), rnd: () => number = Math.random): Review[] {
  const box = known ? KNOWN_BOX : 0;
  const due = known ? new Date(now.getTime() + intervalDays(KNOWN_BOX, rnd) * DAY) : now;
  return (['ru_pt', 'pt_ru'] as Direction[]).map((direction) => ({
    word_id: wordId, direction, box, due_at: due.toISOString(), correct: 0, wrong: 0, last_answer_at: null, last_wrong_at: null,
  }));
}
