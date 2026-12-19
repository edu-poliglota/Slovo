// Dados do app: tudo fica primeiro no celular (funciona sem internet).
// Com login Google, baixa as listas do site e envia as revisões por uma fila.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  answer as srsAnswer, dayKey, separateReviews, plainKey, reviewKey, usable, uuid, videoKey,
  type Direction, type ParsedRow, type Review, type SavedVideo, type Word, type WordList,
} from '@slovo/core';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Settings {
  sessionSize: number;
  maxNew: number;
  autoSpeak: boolean;
  /** Listas escolhidas para estudar (vazio = todas). */
  listIds: string[];
  /** Língua de estudo (ru, de, en). null = ainda não escolheu: o app pergunta logo depois do login. */
  language: string | null;
}
export const DEFAULT_SETTINGS: Settings = { sessionSize: 15, maxNew: 5, autoSpeak: true, listIds: [], language: null };

interface Data {
  lists: WordList[];
  words: Word[];
  reviews: Record<string, Review>;
  studyDays: string[];
  /** Revisões ainda não enviadas para a nuvem. */
  queue: string[];
  lastPull: string | null;
  /** Vídeo do YouTube de cada lista importada pelo site (chave: nome-base sem acento). */
  videos?: Record<string, SavedVideo>;
  /** Separação "conheço / não conheço" feita neste celular (só para mostrar as contas em Progresso). */
  marks?: Record<string, 'k' | 'n'>;
}
const EMPTY: Data = { lists: [], words: [], reviews: {}, studyDays: [], queue: [], lastPull: null, videos: {}, marks: {} };

const dataKey = (owner: string) => `slovo:data:${owner}`;
const SETTINGS_KEY = 'slovo:settings';

export type SyncState = 'local' | 'idle' | 'syncing' | 'offline' | 'error';

class Store {
  private owner = 'guest';
  private data: Data = { ...EMPTY };
  private listeners = new Set<() => void>();
  private version = 0;
  private reviewMap = new Map<string, Review>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  settings: Settings = { ...DEFAULT_SETTINGS };
  sync: SyncState = 'local';
  lastError: string | null = null;
  private cloud: SupabaseClient | null = null;
  private userId: string | null = null;
  /** Listas e palavras da língua escolhida, refeitas só quando os dados mudam. */
  private view = { v: -1, lists: [] as WordList[], words: [] as Word[] };

  // ---------- leitura ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  /** Língua de estudo (russo até escolher). */
  get language() {
    return this.settings.language ?? 'ru';
  }
  /** Todas as listas, de todas as línguas. */
  get allLists() {
    return this.data.lists.filter((l) => !l.deleted_at);
  }
  private refreshView() {
    if (this.view.v === this.version) return this.view;
    const lang = this.language;
    const lists = this.allLists.filter((l) => (l.language || 'ru') === lang);
    const ids = new Set(lists.map((l) => l.id));
    // Sem tradução (ou sem a palavra) a palavra não aparece no app.
    const words = this.data.words.filter((w) => usable(w) && ids.has(w.list_id));
    this.view = { v: this.version, lists, words };
    return this.view;
  }
  /** Listas da língua escolhida. */
  get lists() {
    return this.refreshView().lists;
  }
  /** Palavras da língua escolhida. */
  get words() {
    return this.refreshView().words;
  }
  get reviews() {
    return this.reviewMap;
  }
  get studyDays() {
    return this.data.studyDays;
  }
  get marks() {
    return this.data.marks ?? {};
  }
  get pending() {
    return this.data.queue.length;
  }
  get isCloud() {
    return !!this.cloud;
  }
  /** Vídeo da lista ("Nome", "Nome 2"… usam o vídeo de "Nome"). */
  videoOf(list: { name: string } | undefined): SavedVideo | null {
    if (!list) return null;
    const v = this.data.videos ?? {};
    return v[plainKey(list.name)] ?? v[videoKey(list.name)] ?? null;
  }
  listOf(word: Word) {
    return this.data.lists.find((l) => l.id === word.list_id);
  }
  languageOf(word: Word) {
    return this.listOf(word)?.language ?? 'ru';
  }

  private emit() {
    this.version++;
    this.reviewMap = new Map(Object.entries(this.data.reviews));
    this.listeners.forEach((f) => f());
  }
  private persist() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    const owner = this.owner;
    const snapshot = JSON.stringify(this.data);
    this.saveTimer = setTimeout(() => void AsyncStorage.setItem(dataKey(owner), snapshot), 150);
  }
  private change() {
    this.persist();
    this.emit();
  }

  // ---------- início ----------
  async load(owner: string, cloud: SupabaseClient | null) {
    this.owner = owner;
    this.cloud = cloud;
    this.userId = cloud ? owner : null;
    this.sync = cloud ? 'idle' : 'local';
    const [raw, rawSettings] = await Promise.all([AsyncStorage.getItem(dataKey(owner)), AsyncStorage.getItem(SETTINGS_KEY)]);
    try {
      this.data = raw ? { ...EMPTY, ...(JSON.parse(raw) as Data) } : { ...EMPTY };
    } catch {
      this.data = { ...EMPTY };
    }
    try {
      if (rawSettings) this.settings = { ...DEFAULT_SETTINGS, ...(JSON.parse(rawSettings) as Settings) };
    } catch {}
    this.emit();
  }

  setSettings(patch: Partial<Settings>) {
    // Trocou de língua: a escolha de listas era da outra língua, volta para "todas".
    if (patch.language && patch.language !== this.settings.language) patch = { ...patch, listIds: [] };
    const changedLang = !!patch.language && patch.language !== this.settings.language;
    this.settings = { ...this.settings, ...patch };
    void AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    this.emit();
    // Com conta, a língua vai para a conta: o site usa a mesma.
    if (changedLang && this.cloud) void this.cloud.auth.updateUser({ data: { slovo_language: patch.language } }).catch(() => undefined);
  }

  // ---------- estudo ----------
  answer(word: Word, dir: Direction, correct: boolean, retry = false) {
    const k = reviewKey(word.id, dir);
    const now = new Date();
    this.data.reviews[k] = srsAnswer(this.data.reviews[k], word.id, dir, correct, now, retry);
    const today = dayKey(now);
    if (!this.data.studyDays.includes(today)) this.data.studyDays = [...this.data.studyDays.slice(-400), today];
    if (this.cloud && !this.data.queue.includes(k)) this.data.queue.push(k);
    this.change();
  }

  /** Grava a separação "conheço / não conheço". Palavra já estudada não muda. */
  separate(marks: { word: Word; known: boolean }[]) {
    if (!marks.length) return;
    const now = new Date();
    const m = { ...(this.data.marks ?? {}) };
    for (const { word, known } of marks) {
      if (this.data.reviews[reviewKey(word.id, 'ru_pt')] || this.data.reviews[reviewKey(word.id, 'pt_ru')]) continue;
      for (const r of separateReviews(word.id, known, now)) {
        const k = reviewKey(r.word_id, r.direction);
        this.data.reviews[k] = r;
        if (this.cloud && !this.data.queue.includes(k)) this.data.queue.push(k);
      }
      m[word.id] = known ? 'k' : 'n';
    }
    this.data.marks = m;
    this.change();
    void this.syncNow();
  }

  /** Exclui a lista (com conta: no site também, marcando deleted_at como o site faz). */
  async deleteList(id: string) {
    if (this.cloud) {
      const sb = this.cloud;
      const at = new Date().toISOString();
      const w = await sb.from('words').update({ deleted_at: at }).eq('list_id', id).is('deleted_at', null);
      if (w.error) throw w.error;
      const l = await sb.from('lists').update({ deleted_at: at }).eq('id', id).is('deleted_at', null);
      if (l.error) throw l.error;
    }
    this.deleteListLocal(id);
  }

  // ---------- importar (colar tabela no app) ----------
  /** Salva as linhas prontas numa lista (nova ou existente). Com login, grava direto na nuvem. */
  async importRows(listName: string, rows: ParsedRow[], listId?: string): Promise<number> {
    const ready = rows.filter((r) => !r.problems.length);
    if (!ready.length) return 0;
    if (this.cloud) {
      const sb = this.cloud;
      let id = listId;
      if (!id) {
        const { data, error } = await sb.from('lists').insert({ name: listName, language: this.language, user_id: this.userId }).select('id').single();
        if (error) throw error;
        id = data.id as string;
      }
      const payload = ready.map((r, i) => ({
        user_id: this.userId, list_id: id, term: r.term, term_notes: r.termNotes, translation: r.translation,
        translation_notes: r.translationNotes, phrase: r.phrase, key: r.key, position: i, deleted_at: null,
      }));
      const { error } = await sb.from('words').upsert(payload, { onConflict: 'list_id,key' });
      if (error) throw error;
      await this.syncNow();
      return ready.length;
    }
    let list = listId ? this.data.lists.find((l) => l.id === listId) : undefined;
    if (!list) {
      list = { id: uuid(), name: listName, language: this.language, updated_at: new Date().toISOString() };
      this.data.lists = [...this.data.lists, list];
    }
    const lid = list.id;
    const words = this.data.words.slice();
    ready.forEach((r, i) => {
      const at = words.findIndex((w) => w.list_id === lid && w.key === r.key && !w.deleted_at);
      const w: Word = {
        id: at >= 0 ? words[at].id : uuid(), list_id: lid, term: r.term, term_notes: r.termNotes, translation: r.translation,
        translation_notes: r.translationNotes, phrase: r.phrase, key: r.key, position: i, updated_at: new Date().toISOString(),
      };
      if (at >= 0) words[at] = w;
      else words.push(w);
    });
    this.data.words = words;
    this.change();
    return ready.length;
  }

  /** Tira a lista deste celular (com o progresso dela). */
  deleteListLocal(id: string) {
    const ids = new Set(this.data.words.filter((w) => w.list_id === id).map((w) => w.id));
    this.data.lists = this.data.lists.filter((l) => l.id !== id);
    this.data.words = this.data.words.filter((w) => w.list_id !== id);
    for (const k of Object.keys(this.data.reviews)) if (ids.has(k.split(':')[0])) delete this.data.reviews[k];
    this.data.queue = this.data.queue.filter((k) => !ids.has(k.split(':')[0]));
    if (this.data.marks) for (const k of ids) delete this.data.marks[k];
    this.change();
  }

  // ---------- sincronização ----------
  private syncing: Promise<void> | null = null;
  syncNow(): Promise<void> {
    if (!this.cloud) return Promise.resolve();
    if (!this.syncing) {
      this.syncing = this.doSync().finally(() => {
        this.syncing = null;
      });
    }
    return this.syncing;
  }

  private async doSync() {
    const sb = this.cloud!;
    this.sync = 'syncing';
    this.emit();
    try {
      await this.push(sb);
      await this.pull(sb);
      await this.pullVideos(sb);
      this.sync = 'idle';
      this.lastError = null;
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      this.sync = /network|fetch|Failed/i.test(msg) ? 'offline' : 'error';
      this.lastError = msg;
    }
    this.change();
  }

  private async push(sb: SupabaseClient) {
    const keys = this.data.queue.slice();
    if (!keys.length) return;
    const rows = keys
      .map((k) => this.data.reviews[k])
      .filter((r): r is Review => !!r && this.data.words.some((w) => w.id === r.word_id))
      .map((r) => ({
        user_id: this.userId, word_id: r.word_id, direction: r.direction, box: r.box, due_at: r.due_at,
        correct: r.correct, wrong: r.wrong, last_answer_at: r.last_answer_at, last_wrong_at: r.last_wrong_at,
      }));
    if (rows.length) {
      const { error } = await sb.from('reviews').upsert(rows, { onConflict: 'word_id,direction' });
      if (error) throw error;
    }
    this.data.queue = this.data.queue.filter((k) => !keys.includes(k));
  }

  private async fetchAll<T>(sb: SupabaseClient, table: string, since: string | null): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += 1000) {
      let q = sb.from(table).select('*').order('updated_at', { ascending: true }).range(from, from + 999);
      if (since) q = q.gt('updated_at', since);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...((data ?? []) as T[]));
      if (!data || data.length < 1000) return out;
    }
  }

  private async pullVideos(sb: SupabaseClient) {
    const { data } = await sb.auth.getUser();
    const videos = data.user?.user_metadata?.['slovo_videos'];
    if (videos && typeof videos === 'object') this.data.videos = videos as Record<string, SavedVideo>;
    // Língua escolhida no site (ou em outro celular) vale aqui também.
    const lang = data.user?.user_metadata?.['slovo_language'];
    if (typeof lang === 'string' && lang !== this.settings.language) {
      this.settings = { ...this.settings, language: lang, listIds: [] };
      void AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    }
  }

  private async pull(sb: SupabaseClient) {
    const since = this.data.lastPull;
    const [lists, words, reviews] = await Promise.all([
      this.fetchAll<WordList>(sb, 'lists', since),
      this.fetchAll<Word>(sb, 'words', since),
      this.fetchAll<Review>(sb, 'reviews', since),
    ]);
    let max = since ?? '';
    const bump = (r: { updated_at?: string }) => {
      if (r.updated_at && r.updated_at > max) max = r.updated_at;
    };
    const lmap = new Map(this.data.lists.map((l) => [l.id, l]));
    for (const l of lists) {
      bump(l);
      if (l.deleted_at) lmap.delete(l.id);
      else lmap.set(l.id, { id: l.id, name: l.name, language: l.language, updated_at: l.updated_at });
    }
    const wmap = new Map(this.data.words.map((w) => [w.id, w]));
    for (const w of words) {
      bump(w);
      if (w.deleted_at || !lmap.has(w.list_id)) wmap.delete(w.id);
      else wmap.set(w.id, w);
    }
    for (const r of reviews) {
      bump(r);
      const k = reviewKey(r.word_id, r.direction);
      const mine = this.data.reviews[k];
      const pending = this.data.queue.includes(k);
      if (pending && mine && (mine.last_answer_at ?? '') >= (r.last_answer_at ?? '')) continue;
      this.data.reviews[k] = r;
    }
    this.data.lists = [...lmap.values()];
    this.data.words = [...wmap.values()].filter((w) => lmap.has(w.list_id));
    const alive = new Set(this.data.words.map((w) => w.id));
    for (const k of Object.keys(this.data.reviews)) if (!alive.has(k.split(':')[0])) delete this.data.reviews[k];
    if (max) this.data.lastPull = max;
  }

  // ---------- conta ----------
  /** Primeiro login: leva para a conta as listas, palavras e revisões feitas sem conta. */
  static async moveGuestToCloud(sb: SupabaseClient, userId: string) {
    const raw = await AsyncStorage.getItem(dataKey('guest'));
    if (!raw) return;
    let g: Data;
    try {
      g = { ...EMPTY, ...(JSON.parse(raw) as Data) };
    } catch {
      return;
    }
    if (!g.lists.length && !Object.keys(g.reviews).length) return;
    if (g.lists.length) {
      const { error } = await sb.from('lists').upsert(g.lists.map((l) => ({ id: l.id, name: l.name, language: l.language, user_id: userId })), { onConflict: 'id' });
      if (error) throw error;
    }
    const remap = new Map<string, string>();
    if (g.words.length) {
      const payload = g.words.map((w) => ({
        user_id: userId, list_id: w.list_id, term: w.term, term_notes: w.term_notes, translation: w.translation,
        translation_notes: w.translation_notes, phrase: w.phrase, key: w.key || plainKey(w.term), position: w.position, deleted_at: null,
      }));
      const { data, error } = await sb.from('words').upsert(payload, { onConflict: 'list_id,key' }).select('id,list_id,key');
      if (error) throw error;
      for (const w of g.words) {
        const s = (data ?? []).find((d) => d.list_id === w.list_id && d.key === (w.key || plainKey(w.term)));
        if (s) remap.set(w.id, s.id as string);
      }
    }
    const reviews = Object.values(g.reviews)
      .filter((r) => remap.has(r.word_id))
      .map((r) => ({
        user_id: userId, word_id: remap.get(r.word_id), direction: r.direction, box: r.box, due_at: r.due_at,
        correct: r.correct, wrong: r.wrong, last_answer_at: r.last_answer_at, last_wrong_at: r.last_wrong_at,
      }));
    if (reviews.length) {
      const { error } = await sb.from('reviews').upsert(reviews, { onConflict: 'word_id,direction' });
      if (error) throw error;
    }
    // Os dias estudados ficam só no celular: passam para a conta local.
    const userRaw = await AsyncStorage.getItem(dataKey(userId));
    const u: Data = userRaw ? { ...EMPTY, ...(JSON.parse(userRaw) as Data) } : { ...EMPTY };
    u.studyDays = [...new Set([...u.studyDays, ...g.studyDays])].sort();
    await AsyncStorage.setItem(dataKey(userId), JSON.stringify(u));
    await AsyncStorage.setItem(`${dataKey('guest')}:movido`, raw);
    await AsyncStorage.removeItem(dataKey('guest'));
  }

  async clearThisDevice() {
    this.data = { ...EMPTY };
    await AsyncStorage.removeItem(dataKey(this.owner));
    this.emit();
  }
}

export const store = new Store();
export const moveGuestToCloud = (sb: SupabaseClient, userId: string) => Store.moveGuestToCloud(sb, userId);
