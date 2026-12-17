export type Game = {
  id: number
  title: string
  platform: string
  completed: boolean
}

export async function getGames(signal: AbortSignal): Promise<Game[]> {
  const apiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '')

  if (!apiUrl) {
    throw new Error('VITE_API_URL is required')
  }

  const response = await fetch(`${apiUrl}/games`, { signal })

  if (!response.ok) {
    throw new Error(`Games request failed with status ${response.status}`)
  }

  return response.json()
}
