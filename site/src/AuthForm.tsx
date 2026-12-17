import { useRef, useState, type FormEvent } from 'react'

const minimumPasswordLength = 6

// Load Auth independently so missing configuration leaves the collection usable.
const authClient = import('./supabase.ts')
  .then(({ supabase }) => supabase)
  .catch(() => null)

type Feedback = { kind: 'error' | 'success'; message: string }

function authErrorMessage(code: string | undefined, signingUp: boolean, message: string) {
  switch (code) {
    case 'invalid_credentials':
      return 'The email or password is incorrect.'
    case 'email_not_confirmed':
      return 'Confirm your email before logging in. Check your inbox for the confirmation link.'
    case 'weak_password':
      return message
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Wait a moment and try again.'
    case 'email_address_not_authorized':
      return 'This email address cannot receive a confirmation link from this project.'
    case 'email_address_invalid':
      return 'Enter a valid email address.'
    case 'signup_disabled':
      return 'Signup is currently unavailable.'
    default:
      return signingUp ? 'Could not sign up. Please try again.' : 'Could not log in. Please try again.'
  }
}

export default function AuthForm() {
  const [signingUp, setSigningUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const requestPending = useRef(false)

  function switchMode() {
    setSigningUp(!signingUp)
    setPassword('')
    setFeedback(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (requestPending.current) return

    setFeedback(null)
    if (signingUp && password.length < minimumPasswordLength) {
      setFeedback({ kind: 'error', message: 'Use at least 6 characters for your password.' })
      return
    }

    requestPending.current = true
    setPending(true)

    try {
      const supabase = await authClient
      if (!supabase) {
        setFeedback({ kind: 'error', message: 'Account access is unavailable. Check the site’s Supabase configuration.' })
        return
      }

      const credentials = { email: email.trim(), password }
      const { data, error } = signingUp
        ? await supabase.auth.signUp({
            ...credentials,
            options: { emailRedirectTo: window.location.origin + '/' },
          })
        : await supabase.auth.signInWithPassword(credentials)

      if (error) {
        setFeedback({ kind: 'error', message: authErrorMessage(error.code, signingUp, error.message) })
        return
      }

      setPassword('')
      // A successful signup can still require email confirmation before login.
      const message = signingUp && !data.session
        ? 'Check your email for a confirmation link before logging in.'
        : 'You are logged in.'
      setFeedback({ kind: 'success', message })
    } catch {
      setFeedback({ kind: 'error', message: 'Authentication is temporarily unavailable. Please try again.' })
    } finally {
      requestPending.current = false
      setPending(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} aria-labelledby="auth-heading">
      <h2 id="auth-heading">{signingUp ? 'Create an account' : 'Log in'}</h2>
      <p>The game collection is shared.</p>
      <fieldset disabled={pending}>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            minLength={signingUp ? minimumPasswordLength : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        <div className="actions">
          <button type="submit">{pending ? 'Please wait…' : signingUp ? 'Sign up' : 'Log in'}</button>
          <button type="button" className="secondary-button" onClick={switchMode}>
            {signingUp ? 'Back to login' : 'Create an account'}
          </button>
        </div>
      </fieldset>
      {feedback && (
        <p role={feedback.kind === 'error' ? 'alert' : 'status'}>{feedback.message}</p>
      )}
    </form>
  )
}
