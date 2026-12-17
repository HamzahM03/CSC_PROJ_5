create table public.games (
  id bigint generated always as identity primary key,
  title text not null,
  platform text not null,
  completed boolean not null default false,
  user_id uuid not null references auth.users(id) on delete cascade
);

create index games_user_id_idx on public.games (user_id);

-- Ownership policies will be added with ownership-aware CRUD.
alter table public.games enable row level security;
