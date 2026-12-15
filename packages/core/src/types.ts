export type Direction = 'ru_pt' | 'pt_ru';

export interface WordList {
  id: string;
  name: string;
  language: string;
  updated_at?: string;
  deleted_at?: string | null;
}

export interface Word {
  id: string;
  list_id: string;
  term: string;
  term_notes: string;
  translation: string;
  translation_notes: string;
  phrase: string;
  key: string;
  position: number;
  updated_at?: string;
  deleted_at?: string | null;
}

export interface Review {
  word_id: string;
  direction: Direction;
  /** 0 = nova; 1..6 = caixas */
  box: number;
  due_at: string;
  correct: number;
  wrong: number;
  last_answer_at: string | null;
  last_wrong_at: string | null;
  updated_at?: string;
}
