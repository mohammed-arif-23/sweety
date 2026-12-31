import { useEffect, useState } from 'react'
import Auth from './Auth'
import { api } from './api'

const sessionKey = 'sweety-session'

function storedSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(sessionKey))
    return typeof session?.token === 'string' ? session : null
  } catch {
    return null
  }
}

export default function App() {
  const [session, setSession] = useState(storedSession)
  const [checking, setChecking] = useState(Boolean(session))
  const [error, setError] = useState('')

  function login(data) {
    sessionStorage.setItem(sessionKey, JSON.stringify(data))
    setSession(data)
    setChecking(false)
    setError('')
  }

  function logout() {
    sessionStorage.removeItem(sessionKey)
    setSession(null)
    setChecking(false)
    setError('')
  }

  useEffect(() => {
    if (!session?.token || !checking) return
    const controller = new AbortController()
    api('/me', { token: session.token, signal: controller.signal })
      .then(user => login({ token: session.token, user }))
      .catch(err => {
        if (err.name === 'AbortError') return
        if (err.status === 401) logout()
        else setError(err.message)
      })
    return () => controller.abort()
  }, [session?.token, checking])

  if (checking) return <main className="session-check">
    <p role="status">{error || 'Checking your session…'}</p>
    {error && <button className="primary" onClick={logout}>Return to login</button>}
  </main>

  if (!session) return <Auth onLogin={login}/>

  return <main className="account-screen">
    <header><div className="brand"><span className="brand-mark">S</span> Sweety<span className="brand-dot">.</span></div><button className="primary" onClick={logout}>Log out</button></header>
    <section className="panel"><span className="eyebrow">{session.user.role} account</span><h1>Welcome, {session.user.name}.</h1><p className="muted">You are signed in to Sweety.</p></section>
  </main>
}
