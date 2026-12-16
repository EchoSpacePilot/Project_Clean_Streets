import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { failureMessage, supabase } from '../lib/supabase/client'

type AuthState = Session | null | undefined
const SessionContext = createContext<AuthState>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthState>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, current) => setSession(current))
    return () => data.subscription.unsubscribe()
  }, [])

  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
}

export function useSession() {
  return useContext(SessionContext)
}

export function SignIn() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !supabase) return
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email')).trim()
    const password = String(fields.get('password'))
    setBusy(true)
    setMessage('')
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (!data.session) setMessage('Öffne den Bestätigungslink in deiner E-Mail und melde dich danach an.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (error) {
      setMessage(failureMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <section className="card narrow">
    <h2>{mode === 'signin' ? 'Anmelden' : 'Registrieren'}</h2>
    {!supabase ? <p>Die Datenbankverbindung ist noch nicht eingerichtet.</p> :
      <form className="stack" onSubmit={submit}>
        <label>E-Mail <input type="email" name="email" autoComplete="email" required /></label>
        <label>Passwort <input type="password" name="password" minLength={6}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required /></label>
        <div className="actions">
          <button className="primary" disabled={busy}>{mode === 'signin' ? 'Anmelden' : 'Konto erstellen'}</button>
          <button className="secondary" type="button" disabled={busy} onClick={() => {
            setMessage('')
            setMode(mode === 'signin' ? 'signup' : 'signin')
          }}>{mode === 'signin' ? 'Registrieren' : 'Zur Anmeldung'}</button>
        </div>
      </form>}
    {message && <p role="status">{message}</p>}
  </section>
}

export function RequireSession({ children }: { children: (session: Session) => ReactNode }) {
  const session = useSession()
  if (session === undefined) return <p role="status">Anmeldung wird geladen …</p>
  if (!session) return <SignIn />
  return children(session)
}
