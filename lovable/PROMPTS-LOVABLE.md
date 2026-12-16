# Slovo: prompts para o Lovable (versão econômica)

São **2 prompts**, que gastam ~2 créditos e deixam ~3 para ajustes.
O site só **cadastra e mostra** as palavras. O estudo e o progresso ficam no app Android.

Dicas para não gastar crédito:
- Cole o prompt inteiro de uma vez e não mande mensagens curtas no meio ("e aí?", "continua").
- Se algo sair errado, junte **todos** os ajustes numa mensagem só.
- Mudanças pequenas de texto ou cor dá para fazer você mesmo no modo de edição visual do Lovable, sem prompt.

---

## Prompt 1: site, login, banco e Minhas listas

```
Crie o site "Slovo" (pt-BR) para eu cadastrar vocabulário de russo que estudo num app de celular. Use Lovable Cloud com login só pelo Google.

VISUAL: fontes Inter (texto) e Space Grotesk (títulos). Fundo #E6EBFF; cartões brancos, borda 2px #C9D3FF, cantos 20px. Azul #2B44D6, amarelo #FFD84D, texto #14182B, cinza #6B7189, verde #14904F, vermelho #D32F2F. Barra superior azul: logo "Slovo" branco, links "Minhas listas" e "Importar" (ativo com sublinhado amarelo), à direita o nome do usuário e "Sair". Rodapé em todas as páginas: "Desenvolvido por Eduardo Garcia - 2026".

ENTRADA (sem login): fundo azul com letras Ж Я Щ Ы grandes e translúcidas; "Slovo", "слово · palavra", "Uma palavra por vez, para sempre." e menor "One word at a time, for good."; botão amarelo "Entrar com Google". Depois do login, vá para "Minhas listas".

BANCO: rode exatamente este SQL, sem mudar nomes (o app usa o mesmo banco):
create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  language text not null default 'ru',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  list_id uuid not null references public.lists on delete cascade,
  term text not null,
  term_notes text not null default '',-- ср · gen. живо́тного; pl. живо́тные
  translation text not null,
  translation_notes text not null default '',
  phrase text not null default '',
  key text not null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (list_id, key)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  word_id uuid not null references public.words on delete cascade,
  direction text not null check (direction in ('ru_pt','pt_ru')),
  box int not null default 0,
  due_at timestamptz not null default now(),
  correct int not null default 0,
  wrong int not null default 0,
  last_answer_at timestamptz,
  last_wrong_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (word_id, direction)
);

create index if not exists words_user_updated on public.words (user_id, updated_at);
create index if not exists reviews_user_updated on public.reviews (user_id, updated_at);

create or replace function public.slovo_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['lists','words','reviews'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.slovo_touch()', t);
  end loop;
end $$;

MINHAS LISTAS: cartões por lista (deleted_at nulo) com nome e número de palavras; botão azul "Importar tabela". Ao abrir uma lista: nome editável; tabela Russo | Notas | Português | Notas | Frase (cabeçalho azul com texto branco, linhas alternadas branco/#F3F5FF); clicar numa linha abre um formulário para editar os campos; lixeira por linha e botão "Excluir lista" (com confirmação). Excluir NUNCA apaga: preenche deleted_at = now() (na lista, também nas palavras dela). Busca por russo ou português.

A página "Importar" fica só com o título "Importar" por enquanto.
```

---

## Prompt 2: Importar e login do app

```
1) Crie src/lib/importTable.ts com EXATAMENTE este código:

export type ParsedRow = {
  term: string;
  termNotes: string;
  translation: string;
  translationNotes: string;
  phrase: string;
  key: string;
  problems: string[];
};

export type ParsedTable = { title: string; rows: ParsedRow[] };

const STRESS = /́/g;

export function plainKey(s: string): string {
  return s.normalize('NFD').replace(STRESS, '').normalize('NFC').toLowerCase().replace(/ё/g, 'е').trim();
}

const clean = (s: string) => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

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
      td.querySelectorAll('p,br,div,li').forEach((el) => el.after(' '));
      return td.textContent || '';
    }),
  );
  return parseGrid(grid, title);
}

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

2) Página "Importar", em duas colunas:
- Esquerda: cartão "1. Cole a tabela" (texto: "Copie do Google Docs ou do Word, com o título, e cole aqui") com uma área de colar tracejada. No onPaste use parseHtml(clipboardData.getData('text/html')) se o HTML tiver <table>; senão, parseText(clipboardData.getData('text/plain')). Abaixo, cartão "2. Lista": campo com o título detectado (editável). Se o nome for igual ao de uma lista existente, use essa lista.
- Direita: cartão "3. Confira a prévia", com as etiquetas "N prontas" (verde) e "N para revisar" (amarelo). Tabela com as colunas status | Russo | Notas | Português | Notas | Frase (o mesmo visual de Minhas listas). Na frase, destaque em azul e negrito o trecho de findInPhrase(term, phrase). Linha com problems: fundo #FFE9A8, a mensagem do problema e um campo para completar ali mesmo.
- Rodapé: "Palavras repetidas são atualizadas, não duplicadas." e os botões "Cancelar" e "Salvar N palavras". Salvar cria a lista se for nova (language 'ru') e faz upsert em words com onConflict 'list_id,key' (term, term_notes, translation, translation_notes, phrase, key, position = ordem, deleted_at = null). Só salva as linhas sem problema. Depois, mostre um aviso e abra a lista.

3) Em Minhas listas, botão "Exportar": copia a lista no mesmo formato (1ª linha o nome; depois "Russo⇥Português⇥Frase do vídeo"; uma linha por palavra: russo + " · " + notas, se houver; português + " (" + notas + ")", se houver; frase).

4) Login do app Android: adicione "slovo://auth/callback" às URLs de redirecionamento permitidas do login. No fim, me mostre a URL do projeto (Supabase URL) e a chave publicável (anon/publishable key).
```

> Se o Lovable disser que não dá para adicionar a URL de redirecionamento, me avise: dá para resolver com um Supabase seu, gratuito.
> Nunca me envie a chave secreta (service_role). A chave publicável pode ir no app.
