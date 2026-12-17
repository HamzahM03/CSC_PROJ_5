export type Game = {
  id: number
  title: string
  platform: string
  completed: boolean
}

export type NewGame = Omit<Game, 'id'>

export class GameAuthenticationError extends Error {}

function gamesUrl() {
  const apiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '')

  if (!apiUrl) {
    throw new Error('VITE_API_URL is required')
  }

  return `${apiUrl}/games`
}

async function requestGames(url: string | URL, accessToken: string, options: RequestInit): Promise<Response> {
  if (!accessToken) {
    throw new GameAuthenticationError('Sign in to access the game collection.')
  }

  // Send the session access token so the API can verify the user's identity.
  const headers = new Headers(options.headers)
  headers.set('Authorization', 'Bearer ' + accessToken)

  const response = await fetch(url, { ...options, headers })

  if (response.status === 401) {
    throw new GameAuthenticationError('Your session could not be verified. Log out and log in again.')
  }

  if (!response.ok) {
    throw new Error(`Games request failed with status ${response.status}`)
  }

  return response
}

export async function getGames(accessToken: string, signal: AbortSignal, platform?: string): Promise<Game[]> {
  const url = new URL(gamesUrl(), window.location.href)
  if (platform) url.searchParams.set('platform', platform)

  const response = await requestGames(url, accessToken, { signal })
  return response.json()
}

async function saveGame(
  url: string,
  method: 'POST' | 'PUT',
  game: NewGame,
  accessToken: string,
  signal: AbortSignal,
): Promise<void> {
  await requestGames(url, accessToken, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(game),
    signal,
  })
}

export async function createGame(game: NewGame, accessToken: string, signal: AbortSignal): Promise<void> {
  await saveGame(gamesUrl(), 'POST', game, accessToken, signal)
}

export async function updateGame(id: number, game: NewGame, accessToken: string, signal: AbortSignal): Promise<void> {
  await saveGame(gamesUrl() + '/' + id, 'PUT', game, accessToken, signal)
}

export async function deleteGame(id: number, accessToken: string, signal: AbortSignal): Promise<void> {
  await requestGames(gamesUrl() + '/' + id, accessToken, { method: 'DELETE', signal })
}
