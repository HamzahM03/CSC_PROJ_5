alter table public.games enable row level security;

-- Replace the default API grants with authenticated game CRUD only.
revoke all privileges on table public.games from public, anon, authenticated;
grant select, insert, update, delete on table public.games to authenticated;

-- Identity-generated IDs do not require direct sequence access.
revoke all privileges on sequence public.games_id_seq from public, anon, authenticated;

create policy games_select_own
on public.games for select to authenticated
using ((select auth.uid()) = user_id);

create policy games_insert_own
on public.games for insert to authenticated
with check ((select auth.uid()) = user_id);

-- Check both the previous and updated owner to prevent reassignment.
create policy games_update_own
on public.games for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy games_delete_own
on public.games for delete to authenticated
using ((select auth.uid()) = user_id);
