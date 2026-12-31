import { useEffect, useState } from 'react'
import { api } from './api'
import { localToday, displayDate, slots } from './format'
import ReadingForm from './ReadingForm'
import Reports from './Reports'

export default function Dashboard({ session, logout }) {
  const { token, user } = session
  const doctor = user.role === 'doctor'
  const [date, setDate] = useState(localToday)
  const [patients, setPatients] = useState(null)
  const [patientId, setPatientId] = useState('')
  const [reports, setReports] = useState(null)
  const [listing, setListing] = useState(null)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState(null)

  function handleError(err) {
    if (err.name === 'AbortError') return
    if (err.status === 401) logout()
    else setError(err.message)
  }

  useEffect(() => {
    if (!doctor) return
    const controller = new AbortController()
    api('/patients', { token, signal: controller.signal }).then(items => {
      setPatients(items)
      setPatientId(items.length ? String(items[0].id) : '')
    }).catch(handleError)
    return () => controller.abort()
  }, [doctor, token])

  useEffect(() => {
    if (doctor && !patientId) return
    const controller = new AbortController()
    setReports(null)
    const query = new URLSearchParams({ date, ...(doctor ? { patientId } : {}) })
    api('/reports?' + query, { token, signal: controller.signal }).then(setReports).catch(handleError)
    return () => controller.abort()
  }, [token, doctor, date, patientId, revision])

  useEffect(() => {
    if (doctor) return
    const controller = new AbortController()
    setListing(null)
    api('/readings?page=' + page + '&limit=20', { token, signal: controller.signal }).then(data => {
      if (page > Math.max(1, data.totalPages)) setPage(Math.max(1, data.totalPages))
      else setListing(data)
    }).catch(handleError)
    return () => controller.abort()
  }, [token, doctor, page, revision])

  async function save(body, id) {
    setError('')
    try {
      await api('/readings' + (id ? '/' + id : ''), { token, method: id ? 'PUT' : 'POST', body })
      setEditing(null)
      setDate(body.date)
      setPage(1)
      setNotice(id ? 'Reading updated.' : 'Reading added.')
      setRevision(value => value + 1)
    } catch (err) {
      if (err.status === 401) logout()
      throw err
    }
  }

  async function remove(reading) {
    if (!window.confirm('Delete this reading?')) return
    setDeleting(reading.id)
    setError('')
    try {
      await api('/readings/' + reading.id, { token, method: 'DELETE' })
      if (editing?.id === reading.id) setEditing(null)
      setNotice('Reading deleted.')
      setRevision(value => value + 1)
    } catch (err) {
      handleError(err)
    } finally {
      setDeleting(null)
    }
  }

  function edit(reading) {
    setEditing(reading)
    document.getElementById('reading-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return <main className="dashboard">
    <header className="dashboard-header">
      <div className="brand"><span className="brand-mark">S</span> Sweety<span className="brand-dot">.</span></div>
      <div className="account-info"><span>{user.name} · {doctor ? 'Doctor' : 'Patient'}</span><button className="secondary" onClick={logout}>Log out</button></div>
    </header>
    <div className="page-header">
      <div><span className="eyebrow">{doctor ? 'Doctor workspace' : 'Personal dashboard'}</span><h1>{doctor ? 'Patient reports' : 'Hello, ' + user.name.split(' ')[0] + '.'}</h1><p className="muted">{doctor ? 'Review glucose records of assigned patients.' : 'Keep track of your daily glucose readings.'}</p></div>
      <div className="filters">
        {doctor && <label>Patient<select value={patientId} onChange={event => { setReports(null); setError(''); setPatientId(event.target.value) }}><option value="" disabled>Select a patient</option>{(patients || []).map(patient => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label>}
        <label>Report date<input type="date" value={date} max={localToday()} onChange={event => { if (event.target.value) { setError(''); setReports(null); setDate(event.target.value); setEditing(null) } }}/></label>
      </div>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <div className="notice" role="status">{notice}<button className="text-button" onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    {doctor && patients?.length === 0 ? <section className="panel empty">No patients are assigned to this account.</section> :
      <div className={doctor ? 'workspace doctor' : 'workspace'}>
        <div className="report-column">{reports ? <Reports reports={reports}/> : <section className="panel empty">{error ? 'Reports unavailable.' : 'Loading reports…'}</section>}</div>
        {!doctor && <ReadingForm date={date} editing={editing} onSave={save} onCancel={() => setEditing(null)}/>}
      </div>}
    {!doctor && <section className="panel history">
      <div className="section-head"><div><span className="eyebrow">Your records</span><h2>Reading history</h2></div><span className="muted">{listing ? listing.total + ' readings' : ''}</span></div>
      {!listing ? <div className="empty">{error ? 'Could not load history.' : 'Loading readings…'}</div> : !listing.readings.length ? <div className="empty">No readings yet. Add your first reading above.</div> :
        <div className="table-wrap"><table><thead><tr><th>Date</th><th>Time slot</th><th>Value (mg/dl)</th><th>Actions</th></tr></thead><tbody>{listing.readings.map(reading => <tr key={reading.id}><td>{displayDate(reading.date)}</td><td>{slots[reading.slot]}</td><td className="reading-value">{reading.value}</td><td><div className="actions"><button className="secondary" disabled={deleting !== null} onClick={() => edit(reading)}>Edit</button><button className="secondary danger" disabled={deleting !== null} onClick={() => remove(reading)}>{deleting === reading.id ? 'Deleting…' : 'Delete'}</button></div></td></tr>)}</tbody></table></div>}
      {listing && listing.total > 0 && <div className="pagination"><span>Page {page} of {listing.totalPages}</span><div><button className="secondary" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button><button className="secondary" disabled={page >= listing.totalPages} onClick={() => setPage(value => value + 1)}>Next</button></div></div>}
    </section>}
    <footer>For personal record keeping. Not a medical diagnosis or treatment tool.</footer>
  </main>
}
