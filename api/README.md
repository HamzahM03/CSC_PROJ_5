# Game Collection API

The secured API is live at [https://csc436-proj5-api.vercel.app](https://csc436-proj5-api.vercel.app). The [project README](../README.md) covers local setup, migration order, and API routes. See [production configuration](../README.md#production-configuration) for the Vercel environment variables.

## Verify the Project 5 schema

Run these read-only checks in the Project 5 Supabase SQL Editor after applying both migrations.

```sql
select column_name, data_type, is_nullable, column_default, identity_generation
from information_schema.columns
where table_schema = 'public' and table_name = 'games'
order by ordinal_position;

select pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.games'::regclass;

select indexdef
from pg_indexes
where schemaname = 'public' and tablename = 'games';
```

Expect an identity `bigint` primary key, required text fields `title` and `platform`, and a required boolean `completed` defaulting to `false`. The required UUID `user_id` should reference `auth.users(id)` with `ON DELETE CASCADE` and have an index.

## Verify RLS and API role grants

```sql
select relrowsecurity as rls_enabled
from pg_class
where oid = 'public.games'::regclass;

select policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'games'
order by cmd;

select privilege,
  has_table_privilege('anon', 'public.games', privilege) as anon_allowed,
  has_table_privilege('authenticated', 'public.games', privilege) as authenticated_allowed
from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as permissions(privilege);

select
  has_sequence_privilege('anon', 'public.games_id_seq', 'USAGE, SELECT, UPDATE') as anon_has_sequence_access,
  has_sequence_privilege('authenticated', 'public.games_id_seq', 'USAGE, SELECT, UPDATE') as authenticated_has_sequence_access;
```

Expect RLS enabled and four owner-only policies for `authenticated`. That role has the four CRUD privileges. The `anon` role has no games table privileges. Both roles lack direct sequence access. Use [`attacker-test.http`](../attacker-test.http) to exercise these rules through Express and the Supabase Data API.
