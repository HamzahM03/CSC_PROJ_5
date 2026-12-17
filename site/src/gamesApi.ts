export type Game = {
  id: number
  title: string
  platform: string
  completed: boolean
}

export type NewGame = Omit<Game, 'id'>

function gamesUrl() {
  const apiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '')

  if (!apiUrl) {
    throw new Error('VITE_API_URL is required')
  }

  return `${apiUrl}/games`
}

export async function getGames(signal: AbortSignal, platform?: string): Promise<Game[]> {
  const url = new URL(gamesUrl(), window.location.href)
  if (platform) url.searchParams.set('platform', platform)

  const response = await fetch(url, { signal })

  if (!response.ok) {
    throw new Error(`Games request failed with status ${response.status}`)
  }

  return response.json()
}

async function saveGame(url: string, method: 'POST' | 'PUT', game: NewGame, signal: AbortSignal): Promise<void> {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(game),
    signal,
  })

  if (!response.ok) {
    throw new Error('Game save failed with status ' + response.status)
  }
}

export async function createGame(game: NewGame, signal: AbortSignal): Promise<void> {
  await saveGame(gamesUrl(), 'POST', game, signal)
}

export async function updateGame(id: number, game: NewGame, signal: AbortSignal): Promise<void> {
  await saveGame(gamesUrl() + '/' + id, 'PUT', game, signal)
}

export async function deleteGame(id: number, signal: AbortSignal): Promise<void> {
  const response = await fetch(gamesUrl() + '/' + id, { method: 'DELETE', signal })
  if (!response.ok) {
    throw new Error('Game deletion failed with status ' + response.status)
  }
}
