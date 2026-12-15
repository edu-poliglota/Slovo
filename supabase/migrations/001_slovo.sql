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
