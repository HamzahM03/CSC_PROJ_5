# Game Collection API

A REST API for managing a video game collection. It supports adding, viewing, updating, and deleting games, and filtering the collection by platform.

## Technologies

- Node.js and Express
- TypeScript with ES modules
- Supabase and PostgreSQL
- `dotenv` for local configuration and `tsx` for development

## Local setup

1. Install Node.js 22 or later. Open the project directory and run `npm ci`.
2. Use the Project 5 Supabase project with the [ownership migration](#initialize-the-new-project-5-database) and [RLS migration](#apply-ownership-policies-to-project-5) applied. The API and frontend Auth must use the same Supabase project.
3. Use [`.env.example`](.env.example) as a template for `.env` in this directory. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to your Project 5 values. Keep local environment values in the ignored backend `.env` file. Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins. Use `http://localhost:5173` for local Vite development.

4. Start the development server.

   ```bash
   npm run dev
   ```

The API runs at `http://localhost:3000` by default. Set the optional `PORT` environment variable to use another port. Run `npm run typecheck` to check the TypeScript code.

## Database

The Project 5 `public.games` table preserves the four game fields returned through the API.

| Column | JSON type | Description |
| --- | --- | --- |
| `id` | Number | Database-generated game ID. |
| `title` | String | Game title. |
| `platform` | String | Platform the game is played on. |
| `completed` | Boolean | Whether the game has been completed. |

### Initialize the new Project 5 database

1. Open **SQL Editor** in the new Project 5 Supabase project. Check the project reference before running SQL.
2. Run `select to_regclass('public.games');` and verify it returns `NULL`.
3. Paste the entire [ownership migration](supabase/migrations/20261217210838_create_games_with_ownership.sql) into a single SQL Editor query and run it once.
4. Run the following checks in the same project.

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

   select relrowsecurity as rls_enabled
   from pg_class
   where oid = 'public.games'::regclass;

   select count(*) as policy_count
   from pg_policies
   where schemaname = 'public' and tablename = 'games';

   select count(*) as game_count from public.games;
   ```

   Verify that `id` is a generated-always `bigint` primary key, `title` and `platform` are non-null text, and `completed` is a non-null boolean with default `false`. The new `user_id` column should be a non-null UUID with a foreign key to `auth.users(id)` using `ON DELETE CASCADE`. The indexes should include `games_user_id_idx` on `user_id`. Immediately after the base migration, expect `rls_enabled` to be true and both counts to be zero.

If you later use Supabase CLI to push migrations, reconcile the migration history first. Running the SQL in the dashboard does not record the migration version.

### Apply ownership policies to Project 5

1. After approval, open **SQL Editor** for Project 5 and confirm the project reference. The base migration must already have created `public.games` with its required `user_id` foreign key.
2. Paste the entire [RLS migration](supabase/migrations/20261218152255_add_games_ownership_policies.sql) into a single SQL Editor query and run it once.
3. Verify the policy definitions and API role grants using these read-only queries.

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

   Expect RLS enabled, four policies for `authenticated`, and no grants to `anon`. Authenticated users should have only the four CRUD privileges and no direct sequence access. The update policy checks both the row being updated and the result.

4. For local use of this backend, set `SUPABASE_PUBLISHABLE_KEY` in `api/.env` to the same Project 5 publishable key used by the frontend. Keep `SUPABASE_URL` on Project 5 and retain the existing `CORS_ORIGINS`. Set the new variable on the backend Vercel project before a future deployment.

The server verifies the Bearer token and gives each request its own database client using that token and the publishable key. Database policies apply to the signed-in user, and the Express routes also filter by the verified owner. This backend has no runtime use for `SUPABASE_SERVICE_ROLE_KEY`. A service-role key bypasses RLS and belongs in separate administrative workflows.

## TypeScript

The database types in `src/database.types.ts` are generated
from the Supabase schema. The Supabase client uses these types
to provide type-safe database queries and operations.

## API endpoints

All `/games` routes require `Authorization: Bearer <access_token>`. The API verifies the token and scopes database operations to that user. Rejected credentials return `401` and an Auth service failure returns `503`. Individual routes return `404` for both missing and inaccessible games.

Send `Content-Type: application/json` with POST and PUT requests. Replace `:id` with a game ID. GET and DELETE requests need no body.

### GET /

Checks whether the API is running. Returns `200 OK`.

```json
{ "message": "Game Collection API is running!" }
```

### GET /auth/me

Send `Authorization: Bearer <access_token>` to retrieve the verified user's ID and email. The endpoint returns `401 Unauthorized` for missing or invalid credentials and `503 Service Unavailable` when authentication cannot be verified due to a service failure.

### GET /games

Returns the authenticated user’s games. Use `GET /games?platform=PC` to return only that user’s games whose stored platform is `PC`. If no games match, the response is an empty array.

**Status codes** · `200 OK`, `500 Internal Server Error`

```json
[
  { "id": 42, "title": "Celeste", "platform": "PC", "completed": false }
]
```

### GET /games/:id

Returns a single game.

**Status codes** · `200 OK`, `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`

Example response

```json
{ "id": 42, "title": "Celeste", "platform": "PC", "completed": false }
```

### POST /games

Creates a game owned by the authenticated user. The request requires `title` and `platform`. The API uses `false` when `completed` is omitted.

**Status codes** · `201 Created`, `400 Bad Request`, `500 Internal Server Error`

Example request body

```json
{ "title": "Celeste", "platform": "PC" }
```

Example response

```json
{ "id": 42, "title": "Celeste", "platform": "PC", "completed": false }
```

### PUT /games/:id

Updates the title, platform, and completion status of a game owned by the authenticated user. The request requires all three fields.

**Status codes** · `200 OK`, `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`

Example request body

```json
{ "title": "Celeste", "platform": "PC", "completed": true }
```

Example response

```json
{ "id": 42, "title": "Celeste", "platform": "PC", "completed": true }
```

### DELETE /games/:id

Deletes a game.

**Status codes** · `200 OK`, `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`

Example response

```json
{ "message": "Game deleted successfully" }
```

## curl examples

Use `ACCESS_TOKEN` from a signed-in Supabase session in your local shell. The health check is public.

```bash
curl http://localhost:3000/
curl -H "Authorization: Bearer ${ACCESS_TOKEN}" http://localhost:3000/games
curl -H "Authorization: Bearer ${ACCESS_TOKEN}" 'http://localhost:3000/games?platform=PC'

curl -i -X POST http://localhost:3000/games \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Celeste","platform":"PC"}'
```

Enter the `id` returned by POST when `read` waits for input. The next commands retrieve, update, and delete the game you just created.

```bash
read -r GAME_ID
curl -H "Authorization: Bearer ${ACCESS_TOKEN}" "http://localhost:3000/games/${GAME_ID}"

curl -i -X PUT "http://localhost:3000/games/${GAME_ID}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Celeste","platform":"PC","completed":true}'

curl -i -X DELETE "http://localhost:3000/games/${GAME_ID}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}"
```

## Validation and middleware

The ID routes require a positive safe integer. Game bodies require a title and platform with at least one non-whitespace character. When `completed` is supplied, it must be a JSON boolean, and PUT always requires it. The routes return JSON errors for invalid input and missing records.

The request logger prints the HTTP method and path before `express.json()` parses the body. Each CRUD handler passes Supabase errors to the centralized middleware with `next(error)`. The error handler runs after the routes, logs the error message, and sends a JSON response.

| Status | Example response |
| --- | --- |
| `400 Bad Request` | `{"error":"Invalid game ID"}` |
| `400 Bad Request` | `{"error":"Invalid game data"}` |
| `400 Bad Request` for malformed JSON | `{"error":"Invalid request body"}` |
| `404 Not Found` for a missing game | `{"error":"Game not found"}` |
| `500 Internal Server Error` | `{"error":"Internal server error"}` |

## Production URL

Use the production domain assigned to this API’s Vercel project.
