import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AuthProvider, RequireSession, SignIn, useSession } from './auth'
import { Home } from '../features/map/Home'
import { Report } from '../features/cleanups/Report'
import { CleanupDetail } from '../features/cleanups/CleanupDetail'
import { ReviewDashboard } from '../features/review/ReviewDashboard'
import { failureMessage, supabase } from '../lib/supabase/client'

const LitterDetection = lazy(() => import('../features/litter-detection/LitterDetection'))

function Login() {
  const session = useSession()
  const { state } = useLocation()
  const target = typeof state?.from === 'string' && state.from.startsWith('/cleanup/') ? state.from : '/'
  if (session === undefined) return <p role="status">Anmeldung wird geladen …</p>
  return session ? <Navigate to={target} replace /> : <SignIn />
}

function Navigation() {
  const session = useSession()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  async function signOut() {
    if (!supabase) return
    setError('')
    try {
      const { error: cause } = await supabase.auth.signOut()
      if (cause) throw cause
      navigate('/')
    } catch (cause) {
      setError(failureMessage(cause))
    }
  }

  return <header className="masthead">
    <div className="wrap navigation">
      <Link to="/" className="brand">Project Clean Streets</Link>
      <nav aria-label="Hauptnavigation">
        <NavLink to="/" end>Karte</NavLink>
        <NavLink to="/melden">Melden</NavLink>
        <NavLink to="/bearbeiten">Bearbeiten</NavLink>
        <NavLink to="/bilderkennung">Bilderkennung</NavLink>
        <NavLink to="/admin">Lagebild</NavLink>
        {session ? <button className="nav-button" onClick={signOut}>Abmelden</button> :
          session === null && <NavLink to="/anmelden">Anmelden</NavLink>}
      </nav>
      {error && <p role="alert">{error}</p>}
    </div>
  </header>
}

export function App() {
  return <BrowserRouter>
    <AuthProvider>
      <Navigation />
      <main className="wrap">
        <Routes>
          <Route path="/" element={<Home key="map" />} />
          <Route path="/bearbeiten" element={<Home key="work" mode="work" />} />
          <Route path="/melden" element={<div className="stack">
            <h1>Müllstelle melden</h1>
            <RequireSession>{(session) => <Report key={session.user.id} user={session.user.id} />}</RequireSession>
          </div>} />
          <Route path="/cleanup/:id" element={<CleanupDetail />} />
          <Route path="/bilderkennung" element={<Suspense fallback={<p role="status">Bilderkennung wird geladen …</p>}><LitterDetection /></Suspense>} />
          <Route path="/admin" element={<RequireSession>{(session) => <ReviewDashboard key={session.user.id} />}</RequireSession>} />
          <Route path="/anmelden" element={<Login />} />
          <Route path="*" element={<><h1>Seite nicht gefunden</h1><Link to="/">Zur Karte</Link></>} />
        </Routes>
      </main>
    </AuthProvider>
  </BrowserRouter>
}
