import { useEffect, useRef, useState, type FormEvent } from 'react'
import AuthPanel from './AuthPanel.tsx'
import { createGame, deleteGame, getGames, updateGame, type Game, type NewGame } from './gamesApi.ts'

const emptyGame: NewGame = { title: '', platform: '', completed: false }

type Collection =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; games: Game[] }

function App() {
  const [collection, setCollection] = useState<Collection>({ status: 'loading' })
  const [selectedPlatform, setSelectedPlatform] = useState('')
  const [platforms, setPlatforms] = useState<string[]>([])
  const collectionRequest = useRef<AbortController | null>(null)

  const [game, setGame] = useState(emptyGame)
  const [formError, setFormError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [pendingOperation, setPendingOperation] = useState<'create' | 'update' | 'delete' | null>(null)
  const [collectionVersion, setCollectionVersion] = useState(0)
  const operationPending = useRef(false)
  const titleInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    collectionRequest.current = controller

    getGames(controller.signal, selectedPlatform)
      .then((games) => {
        if (!controller.signal.aborted) {
          setCollection({ status: 'loaded', games })
          if (!selectedPlatform) {
            setPlatforms([...new Set(games.map((game) => game.platform))])
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCollection({ status: 'error' })
        }
      })

    return () => controller.abort()
  }, [collectionVersion, selectedPlatform])

  function changePlatform(platform: string) {
    if (platform === selectedPlatform) return

    collectionRequest.current?.abort()
    setSelectedPlatform(platform)
    setCollection({ status: 'loading' })
  }

  function resetForm() {
    setEditingId(null)
    setGame(emptyGame)
    setFormError('')
  }

  function startEditing(record: Game) {
    if (operationPending.current) return

    setEditingId(record.id)
    setGame({ title: record.title, platform: record.platform, completed: record.completed })
    setFormError('')
    titleInput.current?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (operationPending.current) return

    const title = game.title.trim()
    const platform = game.platform.trim()

    if (!title || !platform) {
      setFormError('Enter both a title and a platform.')
      return
    }

    operationPending.current = true
    setPendingOperation(editingId === null ? 'create' : 'update')
    setFormError('')
    setDeleteError('')

    try {
      const details = { title, platform, completed: game.completed }

      if (editingId === null) {
        await createGame(details)
      } else {
        await updateGame(editingId, details)
      }

      setPlatforms((known) => [...new Set([...known, platform])])

      resetForm()
      setCollectionVersion((version) => version + 1)
    } catch {
      const action = editingId === null ? 'add' : 'update'
      setFormError('Could not ' + action + ' the game. Your entries have been kept so you can try again.')
    } finally {
      operationPending.current = false
      setPendingOperation(null)
    }
  }

  async function handleDelete(record: Game) {
    if (operationPending.current || !window.confirm('Delete "' + record.title + '"?')) return

    operationPending.current = true
    setPendingOperation('delete')
    setDeleteError('')

    try {
      await deleteGame(record.id)
      if (editingId === record.id) resetForm()
      setCollectionVersion((version) => version + 1)
    } catch {
      setDeleteError('Could not delete "' + record.title + '". Try again.')
    } finally {
      operationPending.current = false
      setPendingOperation(null)
    }
  }

  const submitLabel = editingId === null ? 'Add game' : 'Save changes'

  return (
    <main>
      <h1>Game Collection</h1>
      <p>Keep track of video games and which ones are finished in a shared collection.</p>

      <AuthPanel />

      <form onSubmit={handleSubmit} noValidate>
        <h2>{editingId === null ? 'Add a game' : 'Edit game'}</h2>
        <fieldset disabled={pendingOperation !== null} aria-label="Game details">
          <label>
            Title
            <input
              name="title"
              ref={titleInput}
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
          <div className="actions">
            <button type="submit">
              {pendingOperation === 'create' && 'Adding game…'}
              {pendingOperation === 'update' && 'Saving changes…'}
              {pendingOperation !== 'create' && pendingOperation !== 'update' && submitLabel}
            </button>
            {editingId !== null && (
              <button type="button" className="secondary-button" onClick={resetForm}>Cancel</button>
            )}
          </div>
        </fieldset>
        {formError && <p role="alert">{formError}</p>}
      </form>

      {deleteError && <p className="delete-error" role="alert">{deleteError}</p>}

      <label className="platform-filter">
        Filter by platform
        <select value={selectedPlatform} onChange={(event) => changePlatform(event.target.value)}>
          <option value="">All platforms</option>
          {[...platforms].sort((a, b) => a.localeCompare(b)).map((platform) => (
            <option key={platform} value={platform}>{platform}</option>
          ))}
        </select>
      </label>

      {collection.status === 'loading' && <p role="status">Loading games…</p>}
      {collection.status === 'error' && <p role="alert">Could not load the game collection.</p>}
      {collection.status === 'loaded' && (
        collection.games.length === 0 ? (
          <p role="status">
            {selectedPlatform ? 'No games match this platform.' : 'Your game collection is empty.'}
          </p>
        ) : (
          <table aria-label="Games">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Title</th>
                <th scope="col">Platform</th>
                <th scope="col">Completed</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {collection.games.map((game) => (
                <tr key={game.id}>
                  <td>{game.id}</td>
                  <th scope="row">{game.title}</th>
                  <td>{game.platform}</td>
                  <td>{game.completed ? 'Yes' : 'No'}</td>
                  <td>
                    <div className="actions">
                      <button
                        type="button"
                        className="secondary-button"
                        aria-label={'Edit ' + game.title}
                        disabled={pendingOperation !== null}
                        onClick={() => startEditing(game)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="secondary-button delete-button"
                        aria-label={'Delete ' + game.title}
                        disabled={pendingOperation !== null}
                        onClick={() => handleDelete(game)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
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
