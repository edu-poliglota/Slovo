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
  // '(', '·' e ';' sempre abrem nota. A vírgula só abre quando vem uma marca de gramática
  // ('живо́тное, ср'); em expressões ('Приве́т, друзья́!') ela faz parte do texto.
  const grammar =
    /,\s*(?:м|ж|ср|мн|pl|gen|dat|acc|acus|instr|prep|impf|pf|perf|несов|сов)(?=[\s.,;]|$)/i;
  const marks = [t.search(/[(·;]/), t.search(grammar)].filter((n) => n >= 0);
  const i = marks.length ? Math.min(...marks) : -1;
  if (i < 0) return { main: t, notes: '' };
  const main = t.slice(0, i).trim();
  const notes = t
    .slice(i)
    .replace(/^\(([^)]*)\)/, '$1') // '(ср) · gen.' → 'ср · gen.'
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

type Col = 'ru' | 'pt' | 'phrase' | 'x';
/** Reconhece o cabeçalho; coluna desconhecida (ex.: 'Tom') vira 'x' e é ignorada. */
function headerColumns(cells: string[]): Col[] | null {
  const m = cells.map((c): Col | null => {
    const s = c.toLowerCase();
    // Coluna da palavra estudada (russo, alemão ou inglês).
    if (/russo|рус|alem|deutsch|ingl|english/.test(s)) return 'ru';
    if (/portugu|tradu|significado/.test(s)) return 'pt';
    if (/frase|exemplo|contexto/.test(s)) return 'phrase';
    if (/palavra/.test(s)) return 'ru';
    return null;
  });
  return m.some((x) => x) ? m.map((x) => x ?? 'x') : null;
}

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
    if (!row.term) row.problems.push('Falta a palavra');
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
  const tables = Array.from(d.querySelectorAll('table')).filter(
    (table) => !table.parentElement?.closest('table'),
  );
  const first = tables[0];
  if (!first) return parseText(d.body.innerText || d.body.textContent || '');
  const grids = tables.map((table) =>
    Array.from(table.querySelectorAll('tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td,th')).map((td) => {
        td.querySelectorAll('p,br,div,li').forEach((el) => el.after(' ')); // parágrafos dentro da célula
        return td.textContent || '';
      }),
    ),
  );
  // Documento com várias tabelas (uma por seção): lê todas as de vocabulário,
  // isto é, as que têm Russo e Português no cabeçalho. Sem nenhuma assim, lê a primeira.
  const vocabulary = grids.filter((grid) => {
    const head = grid.map((row) => row.map(clean)).find((row) => row.some(Boolean));
    if (!head || /[Ѐ-ӿ]/.test(head.join(''))) return false;
    const cols = headerColumns(head);
    return !!cols && cols.includes('ru') && cols.includes('pt');
  });
  const chosen = vocabulary.length ? vocabulary : grids.slice(0, 1);
  const rows: ParsedRow[] = [];
  const seen = new Set<string>();
  for (const grid of chosen) {
    for (const row of parseGrid(grid).rows) {
      const problems = row.problems.filter((p) => !p.startsWith('Repetida'));
      if (row.key && seen.has(row.key)) problems.push('Repetida nesta tabela');
      seen.add(row.key);
      rows.push({ ...row, problems });
    }
  }
  return { title: docTitle(d, first), rows };
}

/** Título: o Título/H1 do documento; senão, o último texto antes da primeira tabela. */
function docTitle(d: Document, table: Element): string {
  const heading = d.querySelector('p.title, h1');
  if (heading && clean(heading.textContent || '')) return clean(heading.textContent || '');
  let title = '';
  for (const el of Array.from(d.body.querySelectorAll('h1,h2,h3,h4,p,span,div'))) {
    if (
      el.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING &&
      !el.contains(table)
    ) {
      const t = clean(el.textContent || '');
      if (t) title = t;
    }
  }
  return title;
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
