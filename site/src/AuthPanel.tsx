import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import AuthForm from './AuthForm.tsx'

type Account =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; client: SupabaseClient; session: Session | null }

export default function AuthPanel({ children }: { children: (accessToken: string) => ReactNode }) {
  const [account, setAccount] = useState<Account>({ status: 'loading' })
  const [signingOut, setSigningOut] = useState(false)
  const [signOutFailed, setSignOutFailed] = useState(false)
  const signOutPending = useRef(false)

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    async function initialize() {
      let sessionChanged = false

      try {
        const { supabase } = await import('./supabase.ts')
        if (!active) return

        // Listen before restoring the session so a newer change takes precedence.
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
          if (!active || event === 'INITIAL_SESSION') return

          sessionChanged = true
          if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') setSignOutFailed(false)
          setAccount({ status: 'ready', client: supabase, session })
        })
        unsubscribe = () => subscription.unsubscribe()

        const { data, error } = await supabase.auth.getSession()
        if (error) throw error
        if (active && !sessionChanged) {
          setAccount({ status: 'ready', client: supabase, session: data.session })
        }
      } catch {
        if (active && !sessionChanged) setAccount({ status: 'error' })
      }
    }

    void initialize()

    return () => {
      // Ignore late initialization and remove the listener on unmount.
      active = false
      unsubscribe?.()
    }
  }, [])

  async function handleSignOut() {
    if (account.status !== 'ready' || signOutPending.current) return

    signOutPending.current = true
    setSigningOut(true)
    setSignOutFailed(false)

    try {
      const { error } = await account.client.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      setSignOutFailed(true)
    } finally {
      signOutPending.current = false
      setSigningOut(false)
    }
  }

  return (
    <>
      <section className="auth-panel" aria-label="Account">
        {account.status === 'loading' && <p role="status">Checking your session…</p>}
        {account.status === 'error' && (
          <p role="alert">Could not restore your session. Reload the page to try again.</p>
        )}
        {account.status === 'ready' && (
          account.session ? (
            <>
              <h2>Account</h2>
              <p role="status">
                {account.session.user.email ? 'Signed in as ' + account.session.user.email : 'Signed in'}
              </p>
              <button type="button" disabled={signingOut} onClick={handleSignOut}>
                {signingOut ? 'Logging out…' : 'Log out'}
              </button>
            </>
          ) : signingOut ? (
            <p role="status">Logging out…</p>
          ) : (
            <AuthForm auth={account.client.auth} />
          )
        )}
        {account.status === 'ready' && signOutFailed && (
          <p role="alert">
            {account.session
              ? 'Could not log out. Please try again.'
              : 'Signed out in this browser. Supabase could not finish logging out on the server.'}
          </p>
        )}
      </section>
      {/* The auth listener keeps this token current, including after Supabase refreshes it. */}
      {account.status === 'ready' && account.session && (
        <Fragment key={account.session.user.id}>{children(account.session.access_token)}</Fragment>
      )}
    </>
  )
}
