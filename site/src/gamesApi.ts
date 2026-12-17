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

export async function getGames(signal: AbortSignal): Promise<Game[]> {
  const response = await fetch(gamesUrl(), { signal })

  if (!response.ok) {
    throw new Error(`Games request failed with status ${response.status}`)
  }

  return response.json()
}

export async function createGame(game: NewGame): Promise<void> {
  const response = await fetch(gamesUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(game),
  })

  if (!response.ok) {
    throw new Error(`Game creation failed with status ${response.status}`)
  }
}
