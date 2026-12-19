# Game Collection

CSC 436 Project 5 · Full-Stack Integration · Track A · Gold target

Game Collection lets users sign up with email and password, sign in, and manage a private video game collection. Users can add, view, edit, and delete games, mark them complete, and filter by platform. Sessions persist across page reloads until users sign out or the session ends.

| Location | Contents |
| --- | --- |
| [`api/`](api/) | Express and TypeScript REST API on Node.js, with Supabase Auth and PostgreSQL through `@supabase/supabase-js`. |
| [`site/`](site/) | React and TypeScript frontend built with Vite and styled with plain CSS. |
| [`attacker-test.http`](attacker-test.http) | Repeatable authentication, ownership, RLS, and CORS checks. |

Each application has its own npm lockfile and Vercel project.

## Local setup

Use Node.js 22.12 or later, npm, and a dedicated Supabase project for Project 5. The verification runs used Node.js 24. From a fresh checkout, run these commands at the repository root.

```sh
(cd api && npm ci && cp .env.example .env)
(cd site && npm ci && cp .env.example .env)
```

Set the URL and publishable key from the same Project 5 Supabase project in both ignored `.env` files. The [API template](api/.env.example) and [frontend template](site/.env.example) use placeholders.

| File | Variable | Local example |
| --- | --- | --- |
| `api/.env` | `SUPABASE_URL` | `https://your-project-ref.supabase.co` |
| `api/.env` | `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_your_key` |
| `api/.env` | `CORS_ORIGINS` | `http://localhost:5173` |
| `api/.env` | `PORT` (optional) | `3000` |
| `site/.env` | `VITE_API_URL` | `http://localhost:3000` |
| `site/.env` | `VITE_SUPABASE_URL` | `https://your-project-ref.supabase.co` |
| `site/.env` | `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_your_key` |

`CORS_ORIGINS` takes a comma-separated list of exact browser origins. Use the publishable key in both apps. Keep privileged keys, passwords, and access tokens out of source control.

### Supabase migrations

1. In the **Project 5** Supabase SQL Editor, confirm the project reference and run `select to_regclass('public.games');`. For a fresh database the result is `NULL`. Use only the Project 5 database and apply each migration once.
2. Paste and run [20261217210838_create_games_with_ownership.sql](api/supabase/migrations/20261217210838_create_games_with_ownership.sql) to create the games table, owner foreign key and index, and enable row-level security (RLS).
3. In a separate query, paste and run [20261218152255_add_games_ownership_policies.sql](api/supabase/migrations/20261218152255_add_games_ownership_policies.sql) to grant authenticated CRUD and add owner-only policies. Use the [schema and policy checks](api/README.md) to confirm the result.

SQL Editor execution does not record CLI migration versions. Reconcile migration history before using `supabase db push` on a database initialized through the editor. [Supabase CLI reference](https://supabase.com/docs/reference/cli/supabase-config)

### Start the applications

Run one command per terminal from the repository root.

```sh
cd api && npm run dev
```

```sh
cd site && npm run dev
```

Open `http://localhost:5173`. Check the API at `http://localhost:3000/`. For confirmation links in local development, add `http://localhost:5173/` to the Supabase Auth redirect allow list. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

## API

| Method and path | Authentication | Result |
| --- | --- | --- |
| `GET /` | Public | API health check. |
| `GET /auth/me` | Bearer token | Verified user's ID and email. |
| `GET /games` | Bearer token | The caller's games. Use `?platform=PC` for an exact platform match. |
| `GET /games/:id` | Bearer token | One game owned by the caller. |
| `POST /games` | Bearer token | Creates an owned game and returns it with status `201`. |
| `PUT /games/:id` | Bearer token | Updates an owned game and returns it. |
| `DELETE /games/:id` | Bearer token | Deletes an owned game and returns a confirmation message. |

Send `Content-Type: application/json` for POST and PUT. Both require a nonblank `title` and `platform`. `completed` must be a boolean, defaults to `false` on POST, and is required on PUT. Game responses contain `id`, `title`, `platform`, and `completed`. Individual routes use positive safe decimal integer IDs and return `404` for a missing or inaccessible game. Missing or rejected credentials return `401`.

## Authentication and authorization

1. The React app signs users up or signs them in through Supabase Auth. When email confirmation is required, signup prompts users to check their inbox. Supabase handles session persistence and token refresh. The app restores the session on startup and hides the collection until sign-in.
2. The frontend sends the current access token in `Authorization: Bearer <access_token>`. Express verifies it with `supabase.auth.getUser(token)` and creates a database client for that request using the publishable key and verified token.
3. Express derives ownership from the verified user ID. It assigns that ID on insert, scopes reads and writes to it, and ignores request-supplied ownership fields.

**Private collection decision.** Only the owner can read or change their games. The product has no public collection or sharing feature. Supabase enforces the same rule when callers use its Data API directly.

The `games.user_id` foreign key references `auth.users(id)`, with cascading deletion when an account is deleted. The authenticated role has SELECT, INSERT, UPDATE, and DELETE privileges, and RLS limits each operation to rows where `auth.uid() = user_id`. The UPDATE policy checks both the existing and resulting row, which prevents ownership reassignment. Anonymous users have no games table privileges.

## Verification

Run these checks from the repository root after installing dependencies.

```sh
(cd api && npm run typecheck && npm exec -- tsc --rootDir src --outDir dist)
(cd site && npm run build && npm run lint)
```

Run [`attacker-test.http`](attacker-test.http) with the VS Code REST Client extension.

1. Start the local API against Project 5 and create two confirmed temporary accounts. Sign in as each and obtain its current access token from the Authorization header of a local games request.
2. Set the `CSC_TEST_*` variables listed in the file in the environment used to launch VS Code. Use the local API URL, the Project 5 Supabase URL and publishable key, and the temporary test accounts' tokens.
3. Send the named requests in order and compare the responses with the expected results. For denied writes, check the follow-up owner reads. A denied cross-user write through the Data API can return an empty successful response.
4. Run the cleanup requests, delete the temporary accounts, and clear the test variables.

Local verification passed backend type checking and compilation and the frontend build and lint. All 44 API validation checks and all 42 attacker-test requests passed using the local API and hosted Project 5 Supabase project, including direct Data API checks. Chrome verified authenticated CRUD, filtering, failed login, session restoration, logout, and account switching. Controlled browser failures exercised malformed responses, network errors, and HTTP `401` and `500`. Hosted Supabase rejected login before email confirmation. Live confirmation email delivery, confirmation-link redirects, and natural token expiration remain unverified.

The frontend uses Vite 8.3.7, which fixes the development server vulnerability flagged in 8.3.6. The full frontend npm audit reported zero vulnerabilities after the update. [Vite security advisory](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7)

## Vercel deployment

| Project | Production URL |
| --- | --- |
| Frontend | [https://csc436-proj5-site.vercel.app](https://csc436-proj5-site.vercel.app) |
| API | [https://csc436-proj5-api.vercel.app](https://csc436-proj5-api.vercel.app) |

The secured frontend and API are deployed as separate Vercel projects. Production sign-in was verified with a confirmed course test account. An independent smoke check verified that the frontend and API health endpoint return `200`, and that `GET /games` returns `401` without a token and allows the frontend origin through CORS.

### Production configuration

Set these variables in the corresponding Vercel project's **Production** environment. Both projects use the same migrated Project 5 Supabase project.

| Project | Variable | Production setting |
| --- | --- | --- |
| API | `SUPABASE_URL` | Project 5 Supabase URL |
| API | `SUPABASE_PUBLISHABLE_KEY` | Project 5 publishable key |
| API | `CORS_ORIGINS` | `https://csc436-proj5-site.vercel.app` |
| Frontend | `VITE_SUPABASE_URL` | Project 5 Supabase URL |
| Frontend | `VITE_SUPABASE_PUBLISHABLE_KEY` | Project 5 publishable key |
| Frontend | `VITE_API_URL` | `https://csc436-proj5-api.vercel.app` |

Use the frontend URL as the Supabase Auth Site URL and allow the frontend's root URL for confirmation redirects. Keep email confirmation enabled and configure custom SMTP if users outside the Supabase team need confirmation emails. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

### Deploy with the Vercel CLI

Sign in with `npx vercel login`. For an unlinked checkout, run `npx vercel link` in each application directory and select its Vercel project. From the repository root, deploy each application separately with the following commands. [Vercel CLI deployment guide](https://vercel.com/docs/projects/deploy-from-cli)

```sh
(cd api && npx vercel --prod)
(cd site && npx vercel --prod)
```
