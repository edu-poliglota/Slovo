// Slovo — leitura da tabela colada (Google Docs / Word).
// Formato: título acima da tabela; colunas Russo | Português | Frase do vídeo.
// Usado pelo site (Lovable) e pelo app. Sem dependências.

export type ParsedRow = {
  term: string; // palavra russa com acento tônico (ex.: живо́тное)
  termNotes: string; // ср · gen. живо́тного; pl. живо́тные
  translation: string; // animal
  translationNotes: string; // declina como adjetivo
  phrase: string; // дома́шние живо́тные
  key: string; // forma sem acento, para não duplicar
  problems: string[]; // vazio = pronta
};

export type ParsedTable = { title: string; rows: ParsedRow[] };

const STRESS = /́/g;

/** Forma sem acento e minúscula, usada como chave (ё conta como е). */
export function plainKey(s: string): string {
  return s.normalize('NFD').replace(STRESS, '').normalize('NFC').toLowerCase().replace(/ё/g, 'е').trim();
}

const clean = (s: string) => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

/** "живо́тное (ср) · gen. живо́тного; pl. живо́тные" → palavra + notas */
export function splitRussian(cell: string): { main: string; notes: string } {
  const t = clean(cell);
  const i = t.search(/[(·;,]/);
  if (i < 0) return { main: t, notes: '' };
  const main = t.slice(0, i).trim();
  const notes = t
    .slice(i)
    .replace(/^\(([^)]*)\)/, '$1') // "(ср) · gen." → "ср · gen."
    .replace(/^[\s·;,]+/, '')
    .trim();
  return { main, notes };
}

/** "animal (declina como adjetivo)" → "animal" + "declina como adjetivo" */
export function splitPortuguese(cell: string): { main: string; notes: string } {
  const t = clean(cell);
  const i = t.indexOf('(');
  if (i < 0) return { main: t, notes: '' };
  const main = t.slice(0, i).trim();
  const notes = t.slice(i).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  return { main, notes };
}

type Col = 'ru' | 'pt' | 'phrase';
function headerColumns(cells: string[]): Col[] | null {
  const m = cells.map((c) => {
    const s = c.toLowerCase();
    if (/russo|рус/.test(s)) return 'ru';
    if (/portugu/.test(s)) return 'pt';
    if (/frase|exemplo|contexto/.test(s)) return 'phrase';
    return null;
  });
  return m.some((x) => x) ? (m.map((x, i) => x ?? (['ru', 'pt', 'phrase'] as Col[])[i] ?? 'phrase') as Col[]) : null;
}

/** Linhas já separadas em células (vindas do HTML ou do texto). */
export function parseGrid(grid: string[][], title = ''): ParsedTable {
  let cols: Col[] = ['ru', 'pt', 'phrase'];
  const rows: ParsedRow[] = [];
  const seen = new Set<string>();
  for (const raw of grid) {
    const cells = raw.map(clean);
    if (cells.every((c) => !c)) continue;
    const h = headerColumns(cells);
    if (h && rows.length === 0 && !/[Ѐ-ӿ]/.test(cells.join(''))) {
      cols = h;
      continue;
    }
    const get = (c: Col) => cells[cols.indexOf(c)] ?? '';
    const ru = splitRussian(get('ru'));
    const pt = splitPortuguese(get('pt'));
    const row: ParsedRow = {
      term: ru.main,
      termNotes: ru.notes,
      translation: pt.main,
      translationNotes: pt.notes,
      phrase: get('phrase'),
      key: plainKey(ru.main),
      problems: [],
    };
    if (!row.term) row.problems.push('Falta a palavra em russo');
    if (!row.translation) row.problems.push('Falta a tradução');
    if (row.key && seen.has(row.key)) row.problems.push('Repetida nesta tabela');
    seen.add(row.key);
    rows.push(row);
  }
  return { title: clean(title), rows };
}

/** Texto simples: células separadas por TAB (como o Word/Docs copiam). */
export function parseText(text: string): ParsedTable {
  const lines = text.replace(/\r/g, '').split('\n');
  let title = '';
  const grid: string[][] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    if (!line.includes('\t')) {
      if (!grid.length && !title) title = line;
      continue;
    }
    grid.push(line.split('\t'));
  }
  return parseGrid(grid, title);
}

/** HTML do clipboard (navegador): usa a primeira <table> e o texto antes dela como título. */
export function parseHtml(html: string): ParsedTable {
  const d = new DOMParser().parseFromString(html, 'text/html');
  const table = d.querySelector('table');
  if (!table) return parseText(d.body.innerText || d.body.textContent || '');
  let title = '';
  const all = Array.from(d.body.querySelectorAll('h1,h2,h3,h4,p,span,div'));
  for (const el of all) {
    if (el.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(table)) {
      const t = clean(el.textContent || '');
      if (t) title = t;
    }
  }
  const grid = Array.from(table.querySelectorAll('tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td,th')).map((td) => {
      td.querySelectorAll('p,br,div,li').forEach((el) => el.after(' ')); // parágrafos dentro da célula
      return td.textContent || '';
    }),
  );
  return parseGrid(grid, title);
}

/** Acha na frase a forma flexionada da palavra (живо́тное → живо́тные). */
export function findInPhrase(term: string, phrase: string): { start: number; end: number } | null {
  const k = plainKey(term);
  if (!k || !phrase) return null;
  const stem = k.length > 4 ? k.slice(0, k.length - 2) : k;
  const re = /[\p{L}́-]+/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(phrase))) {
    if (plainKey(m[0]).startsWith(stem)) return { start: m.index, end: m.index + m[0].length };
  }
  return null;
}
