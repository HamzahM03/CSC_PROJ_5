import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createGame, getGames, type Game, type NewGame } from './gamesApi.ts'

const emptyGame: NewGame = { title: '', platform: '', completed: false }

type Collection =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; games: Game[] }

function App() {
  const [collection, setCollection] = useState<Collection>({ status: 'loading' })

  const [game, setGame] = useState(emptyGame)
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [collectionVersion, setCollectionVersion] = useState(0)
  const submitting = useRef(false)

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
  }, [collectionVersion])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const title = game.title.trim()
    const platform = game.platform.trim()

    if (!title || !platform) {
      setFormError('Enter both a title and a platform.')
      return
    }

    submitting.current = true
    setIsSubmitting(true)
    setFormError('')

    try {
      await createGame({ title, platform, completed: game.completed })
      setGame(emptyGame)
      setCollectionVersion((version) => version + 1)
    } catch {
      setFormError('Could not add the game. Your entries have been kept so you can try again.')
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <main>
      <h1>Game Collection</h1>
      <p>Keep track of the video games you own and which ones you’ve finished.</p>

      <form onSubmit={handleSubmit} noValidate>
        <h2>Add a game</h2>
        <fieldset disabled={isSubmitting} aria-label="Game details">
          <label>
            Title
            <input
              name="title"
              value={game.title}
              onChange={(event) => setGame({ ...game, title: event.target.value })}
              required
            />
          </label>
          <label>
            Platform
            <input
              name="platform"
              value={game.platform}
              onChange={(event) => setGame({ ...game, platform: event.target.value })}
              required
            />
          </label>
          <label className="checkbox-label">
            <input
              name="completed"
              type="checkbox"
              checked={game.completed}
              onChange={(event) => setGame({ ...game, completed: event.target.checked })}
            />
            Completed
          </label>
          <button type="submit">{isSubmitting ? 'Adding game…' : 'Add game'}</button>
        </fieldset>
        {formError && <p role="alert">{formError}</p>}
      </form>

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
