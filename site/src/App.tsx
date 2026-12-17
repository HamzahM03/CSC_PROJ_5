import AuthPanel from './AuthPanel.tsx'
import GameCollection from './GameCollection.tsx'

export default function App() {
  return (
    <main>
      <h1>Game Collection</h1>
      <p>Keep track of video games and which ones are finished in a shared collection.</p>

      <AuthPanel>
        <GameCollection />
      </AuthPanel>
    </main>
  )
}
