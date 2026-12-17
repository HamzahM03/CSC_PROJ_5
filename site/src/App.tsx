import { useEffect, useState } from 'react'
import { getGames, type Game } from './gamesApi.ts'

type Collection =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; games: Game[] }

function App() {
  const [collection, setCollection] = useState<Collection>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    getGames(controller.signal)
      .then((games) => {
        if (!controller.signal.aborted) {
          setCollection({ status: 'loaded', games })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCollection({ status: 'error' })
        }
      })

    return () => controller.abort()
  }, [])

  return (
    <main>
      <h1>Game Collection</h1>
      <p>Keep track of the video games you own and which ones you’ve finished.</p>

      {collection.status === 'loading' && <p role="status">Loading games…</p>}
      {collection.status === 'error' && <p role="alert">Could not load the game collection.</p>}
      {collection.status === 'loaded' && (
        collection.games.length === 0 ? (
          <p role="status">Your game collection is empty.</p>
        ) : (
          <table aria-label="Games">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Title</th>
                <th scope="col">Platform</th>
                <th scope="col">Completed</th>
              </tr>
            </thead>
            <tbody>
              {collection.games.map((game) => (
                <tr key={game.id}>
                  <td>{game.id}</td>
                  <th scope="row">{game.title}</th>
                  <td>{game.platform}</td>
                  <td>{game.completed ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}
    </main>
  )
}

export default App
