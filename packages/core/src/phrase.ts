import { plainKey } from './importTable.ts';
// Slovo — campo 'frase' das palavras.
// Linha 1: a frase do vídeo, com o tempo opcional na frente ('[0:42] Да́ша — моя́ лу́чшая подру́га.').
// Linhas seguintes: exemplos com tradução ('Я встре́тилась с подру́гой. | Encontrei minha amiga.').
// Palavras antigas têm só a frase, sem tempo nem exemplos, e continuam valendo.

export type Example = { ru: string; pt: string };
export type PhraseParts = { time: number | null; text: string; examples: Example[] };

const TIME = /^\[(\d{1,2}(?::\d{2}){1,2})\]\s*/;

export function parseTime(text: string): number | null {
  const parts = text.split(':').map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return null;
  return parts.reduce((total, n) => total * 60 + n, 0);
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export function decodePhrase(phrase: string | null | undefined): PhraseParts {
  const lines = (phrase ?? '').split('\n').map((line) => line.trim());
  const first = lines.shift() ?? '';
  const match = TIME.exec(first);
  const examples = lines
    .map((line) => {
      const at = line.indexOf(' | ');
      return at < 0 ? null : { ru: line.slice(0, at).trim(), pt: line.slice(at + 3).trim() };
    })
    .filter((example): example is Example => !!example && !!example.ru);
  return {
    time: match ? parseTime(match[1]!) : null,
    text: match ? first.slice(match[0].length) : first,
    examples,
  };
}

export function encodePhrase({ time, text, examples }: PhraseParts): string {
  const head = (time !== null ? `[${formatTime(time)}] ` : '') + text.replace(/\s+/g, ' ').trim();
  const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/ \| /g, ' / ').trim();
  return [head, ...examples.map((e) => `${clean(e.ru)} | ${clean(e.pt)}`)].join('\n');
}

/** Nível pela frequência, guardado nas notas da palavra ('ж · nível 1'). */
export function levelOf(notes: string | null | undefined): number | null {
  const match = /(?:^|·\s*)nível (\d)\s*$/.exec(notes ?? '');
  return match ? Number(match[1]) : null;
}

export function notesWithoutLevel(notes: string | null | undefined): string {
  return (notes ?? '').replace(/\s*·?\s*nível \d\s*$/, '').trim();
}

// ---------- vídeos do YouTube (guardados pelo site na conta: user_metadata.slovo_videos) ----------
export type SavedVideo = { id: string; title: string };
export const videoUrl = (id: string, seconds?: number | null) =>
  `https://www.youtube.com/watch?v=${id}${seconds ? `&t=${Math.floor(seconds)}s` : ''}`;
export const thumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
/** Chave do vídeo de uma lista: nome-base sem acento ("Nome 2" usa o vídeo de "Nome"). */
export const videoKey = (listName: string) => plainKey(listName.replace(/ \d+$/, ''));
