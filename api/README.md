# Game Collection API

A REST API for managing a video game collection. It supports adding, viewing, updating, and deleting games, and filtering the collection by platform.

## Technologies

- Node.js and Express
- TypeScript with ES modules
- Supabase and PostgreSQL
- `dotenv` for local configuration and `tsx` for development

## Local setup

1. Install Node.js 22 or later. Open the project directory and run `npm ci`.
2. Use a Supabase project with a `public.games` table. If you are starting with an empty project, use the SQL in the [database section](#database).
3. Use [`.env.example`](.env.example) as a template for `.env` in this directory. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to your project values. Keep the service-role key in the ignored backend `.env` file. Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins. Use `http://localhost:5173` for local Vite development.

4. Start the development server.

   ```bash
   npm run dev
   ```

The API runs at `http://localhost:3000` by default. Set the optional `PORT` environment variable to use another port. Run `npm run typecheck` to check the TypeScript code.

## Database

The API uses the `public.games` table.

| Column | JSON type | Description |
| --- | --- | --- |
| `id` | Number | Database-generated game ID. |
| `title` | String | Game title. |
| `platform` | String | Platform the game is played on. |
| `completed` | Boolean | Whether the game has been completed. |

For a new Supabase project, this SQL creates a compatible table.

```sql
create table public.games (
  id bigint generated always as identity primary key,
  title text not null,
  platform text not null,
  completed boolean not null default false
);
```

## TypeScript

The database types in `src/database.types.ts` are generated
from the Supabase schema. The Supabase client uses these types
to provide type-safe database queries and operations.

## API endpoints

Send `Content-Type: application/json` with POST and PUT requests. Replace `:id` with a game ID. GET and DELETE requests need no body.

### GET /

Checks whether the API is running. Returns `200 OK`.

```json
{ "message": "Game Collection API is running!" }
```

### GET /auth/me

Send `Authorization: Bearer <access_token>` to retrieve the verified user's ID and email. The endpoint returns `401 Unauthorized` for missing or invalid credentials and `503 Service Unavailable` when authentication cannot be verified due to a service failure.

### GET /games

Returns a list of games. Use `GET /games?platform=PC` to return only games whose stored platform is `PC`. If no games match, the response is an empty array.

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

Creates a game. The request requires `title` and `platform`. The API uses `false` when `completed` is omitted.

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

Updates a game. The request requires all three fields.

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

Check the API, list games, filter by platform, and create a game.

```bash
curl http://localhost:3000/
curl http://localhost:3000/games
curl 'http://localhost:3000/games?platform=PC'

curl -i -X POST http://localhost:3000/games \
  -H 'Content-Type: application/json' \
  -d '{"title":"Celeste","platform":"PC"}'
```

Enter the `id` returned by POST when `read` waits for input. The next commands retrieve, update, and delete the game you just created.

```bash
read -r GAME_ID
curl "http://localhost:3000/games/${GAME_ID}"

curl -i -X PUT "http://localhost:3000/games/${GAME_ID}" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Celeste","platform":"PC","completed":true}'

curl -i -X DELETE "http://localhost:3000/games/${GAME_ID}"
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
