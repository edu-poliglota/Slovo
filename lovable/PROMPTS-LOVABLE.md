# Slovo: prompts para o Lovable

Cole um prompt por vez no Lovable, na ordem. Espere cada um terminar e confira antes de mandar o próximo.
O site é só para **cadastrar e ver** as palavras. O estudo acontece no app Android, que usa o mesmo banco.

---

## Prompt 1: base, visual e login

```
Crie um site chamado "Slovo", todo em português do Brasil, para eu cadastrar vocabulário de russo que depois estudo num app de celular.

Use o Lovable Cloud com login pelo Google (só Google, sem e-mail e senha).

VISUAL (seguir exatamente):
- Fontes: Inter para textos e Space Grotesk para títulos (Google Fonts, com suporte a cirílico na Inter).
- Fundo da página #E6EBFF. Cartões brancos com borda de 2px #C9D3FF e cantos arredondados de 20px.
- Azul principal #2B44D6, azul suave #E8ECFF, amarelo de destaque #FFD84D, texto #14182B, texto secundário #6B7189.
- Verde #14904F e vermelho #D32F2F só para "pronto/certo" e "erro/problema".
- Barra superior azul (#2B44D6) com o logo "Slovo" em branco (Space Grotesk, negrito), os links "Minhas listas", "Importar" e "Progresso" em branco translúcido, e o link ativo em branco com sublinhado amarelo de 4px. À direita, a inicial do usuário num círculo azul-claro, o primeiro nome e "Sair".
- Botão principal azul com texto branco, altura de 48px, cantos de 14px. Botão secundário branco com borda.
- Rodapé centralizado em todas as páginas: "Desenvolvido por Eduardo Garcia - 2026".
- Textos grandes e legíveis. Nada de animações pesadas.

PÁGINA INICIAL (sem login):
- Fundo azul #2B44D6 com algumas letras cirílicas grandes e translúcidas (Ж, Я, Щ, Ы) flutuando devagar.
- Logo "Slovo", subtítulo "слово · palavra".
- Slogan: "Uma palavra por vez, para sempre." e embaixo, menor: "One word at a time, for good."
- Botão amarelo "Entrar com Google".
- Link "Baixar o app Android" (por enquanto aponta para "#").

Depois do login, vá para "Minhas listas". As páginas "Minhas listas", "Importar" e "Progresso" só abrem com login; por enquanto deixe-as com o título e "Em breve".
```

---

## Prompt 2: banco de dados

```
Crie no banco (Lovable Cloud) exatamente estas tabelas, políticas de segurança (RLS) e gatilhos. Não mude nomes de tabelas nem de colunas: um app de celular vai usar o mesmo banco.

-- Slovo: listas, palavras e revisões. Idempotente.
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
  term text not null,                 -- живо́тное
  term_notes text not null default '',-- ср · gen. живо́тного; pl. живо́тные
  translation text not null,          -- animal
  translation_notes text not null default '',
  phrase text not null default '',    -- дома́шние живо́тные
  key text not null,                  -- животное (sem acento, para não duplicar)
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
  box int not null default 0,         -- 0 = nova, 1..6 = caixas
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

```

---

## Prompt 3: página Importar

```
Implemente a página "Importar". Crie o arquivo src/lib/importTable.ts com EXATAMENTE o código abaixo (não altere a lógica) e use-o na página.

LAYOUT (desktop: 2 colunas; celular: empilhado):
Coluna esquerda:
1. Cartão "1. Cole a tabela": subtítulo "Copie do Google Docs ou do Word (com o título) e cole aqui." e uma área de colar com borda tracejada azul-clara.
   - No evento onPaste, leia primeiro event.clipboardData.getData('text/html'). Se tiver <table>, use parseHtml(html). Senão, use parseText(event.clipboardData.getData('text/plain')).
   - Mostre na área um resumo do que foi colado (primeiras linhas, fonte monoespaçada).
2. Cartão "2. Lista": campo com o nome da lista, preenchido com o título detectado (editável). Embaixo, um seletor "Salvar em: [Lista nova] / [listas existentes]". Se o nome for igual ao de uma lista existente, selecione essa lista automaticamente.

Coluna direita: cartão "3. Confira a prévia"
- Subtítulo: "O que fica entre parênteses ou depois de “·” vira nota e só aparece depois da resposta."
- No canto, etiquetas "N prontas" (verde-claro) e "N para revisar" (amarelo).
- Tabela com o cabeçalho azul (#2B44D6, texto branco, cantos arredondados) e as colunas: (status) | Russo | Notas | Português | Notas | Frase do vídeo. Linhas alternadas em branco e #F3F5FF.
  - Status: círculo verde com ✓ ou círculo amarelo com "!".
  - Russo e Português em negrito; notas em cinza e menores.
  - Na frase, destaque em azul e negrito a parte encontrada por findInPhrase(term, phrase).
  - Linha com problemas (row.problems não vazio): fundo #FFE9A8 e a mensagem do problema no lugar vazio, com um botão "Digitar" que abre um campo para completar ali mesmo. Depois de completar, a linha fica pronta.
  - Toda célula pode ser editada com um clique (para corrigir antes de salvar).
- Rodapé do cartão: à esquerda, "Palavras repetidas são atualizadas, não duplicadas."; à direita, os botões "Cancelar" e "Salvar N palavras" (N = linhas prontas; linhas com problema não são salvas).

SALVAR:
- Se for lista nova, crie-a em "lists" (language 'ru').
- Para cada linha pronta, faça upsert em "words" com onConflict 'list_id,key': term, term_notes, translation, translation_notes, phrase, key, position (ordem da tabela) e deleted_at = null.
- No fim, mostre um aviso "N palavras salvas em <lista>" e vá para a lista em "Minhas listas".

CÓDIGO (src/lib/importTable.ts):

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

```

---

## Prompt 4: Minhas listas

```
Implemente "Minhas listas".
- Grade de cartões, um por lista (ignorando deleted_at não nulo): nome da lista (Space Grotesk), número de palavras e data da última alteração. Um botão azul "Importar tabela" no topo.
- Ao abrir uma lista: título editável (renomear), a tabela de palavras com as mesmas colunas e o mesmo visual da prévia do Importar (sem a coluna de status), com edição de célula por clique (salva direto em "words"; ao mudar o russo, recalcule key com plainKey de src/lib/importTable.ts).
- Em cada linha, um ícone de lixeira: não apague de verdade, preencha deleted_at = now() (o app do celular precisa saber da exclusão).
- Botão "Excluir lista": também só preenche deleted_at na lista e nas palavras dela, depois de confirmar.
- Botão "Exportar": copia para a área de transferência a lista no mesmo formato da importação (primeira linha o nome da lista; depois "Russo<TAB>Português<TAB>Frase do vídeo"; depois uma linha por palavra: russo + " · " + notas, se houver; português + " (" + notas + ")", se houver; frase). Aviso "Tabela copiada".
- Busca por texto no topo da lista (russo ou português, ignorando acentos).
```

---

## Prompt 5: Progresso

```
Implemente "Progresso", lendo as tabelas "words" e "reviews" (que o app do celular preenche; podem estar vazias no começo — mostre "Estude pelo app para ver seu progresso aqui").
Cada palavra tem até 2 linhas em reviews (direction 'ru_pt' e 'pt_ru'). Considere:
- Dominada: as duas direções com box >= 5.
- Aprendendo: alguma revisão com box entre 1 e 4.
- Nova: sem revisão ou box 0.
Mostre:
- 3 cartões grandes no topo: "Dominadas" (verde-claro #D3F5E0), "Aprendendo" (azul #2B44D6 com texto branco), "Novas" (amarelo-claro #FFF3C4), com números grandes.
- "Erros que se repetem": palavras com wrong >= 3 (somando as direções), ordenadas por mais erros, mostrando russo, português, número de erros e a frase do vídeo com a palavra destacada (findInPhrase).
- Por lista: barra de progresso (dominadas / total).
```

---

## Prompt 6: preparar o login do app Android

```
O app Android do Slovo vai usar este mesmo backend (Lovable Cloud) e o mesmo login Google.
1. Adicione "slovo://auth/callback" à lista de URLs de redirecionamento permitidas do login.
2. Me mostre a URL do projeto (Supabase URL) e a chave publicável (anon/publishable key) para eu colocar no app.
```

> Se o Lovable disser que não dá para adicionar a URL de redirecionamento, me avise. A alternativa é ligar ao Lovable um projeto Supabase seu, gratuito, onde essa configuração fica liberada.
> A chave publicável pode ficar no código do app. Nunca me envie a chave secreta (service_role).
