import { useState } from 'react'
import { api } from './api'

export default function Auth({ onLogin }) {
  const [register, setRegister] = useState(false)
  const [fields, setFields] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function change(event) {
    setFields(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const body = register ? fields : { email: fields.email, password: fields.password }
      const session = await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body })
      onLogin(session)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-layout">
    <section className="auth-intro">
      <div className="brand"><span className="brand-mark">S</span> Sweety<span className="brand-dot">.</span></div>
      <div className="intro-copy">
        <span className="eyebrow">Your daily glucose journal</span>
        <h1>Know your numbers.<br/>Own your routine.</h1>
        <p>Record your glucose readings in one place and understand how they change over time.</p>
      </div>
      <div className="intro-metrics"><div><strong>4</strong><span>Daily time slots</span></div><div><strong>3</strong><span>Report periods</span></div></div>
    </section>
    <section className="auth-side">
      <form className="panel auth-form" onSubmit={submit}>
        <span className="eyebrow">Welcome to Sweety</span>
        <h2>{register ? 'Create an account' : 'Welcome back'}</h2>
        <p>{register ? 'Start recording your daily readings.' : 'Log in to your personal dashboard.'}</p>
        {register && <label>Full name<input name="name" autoComplete="name" maxLength={100} required value={fields.name} onChange={change}/></label>}
        <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required value={fields.email} onChange={change}/></label>
        <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} required value={fields.password} onChange={change}/></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}</button>
        <div className="switch">{register ? 'Already registered?' : 'New to Sweety?'} <button className="text-button" type="button" disabled={busy} onClick={() => { setRegister(!register); setError('') }}>{register ? 'Log in' : 'Create an account'}</button></div>
      </form>
    </section>
  </main>
}
