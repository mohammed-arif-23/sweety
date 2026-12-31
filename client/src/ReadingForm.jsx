import { useEffect, useState } from 'react'
import { localToday, slots } from './format'

export default function ReadingForm({ date, editing, onSave, onCancel }) {
  const [fields, setFields] = useState({ date, slot: 'morning', value: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setFields(editing ? { date: editing.date, slot: editing.slot, value: String(editing.value) } : { date, slot: 'morning', value: '' })
    setError('')
  }, [date, editing])

  function change(event) {
    setFields(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!fields.value.trim()) return setError('Please enter a glucose value.')
    if (!/^\d+$/.test(fields.value.trim()) || Number(fields.value) < 40 || Number(fields.value) > 600) {
      return setError('Value must be a whole number between 40 and 600 mg/dl.')
    }
    if (!fields.date) return setError('Please enter a valid date.')
    if (fields.date > localToday()) return setError('Date cannot be in the future.')
    setBusy(true)
    try {
      await onSave({ ...fields, value: Number(fields.value) }, editing?.id)
      setFields(current => ({ ...current, value: '' }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel form-panel" id="reading-form">
    <div className="section-head"><div><span className="eyebrow">Daily log</span><h2>{editing ? 'Edit reading' : 'Add a reading'}</h2></div>{editing && <button className="secondary" disabled={busy} onClick={onCancel}>Cancel</button>}</div>
    <form className="reading-form" onSubmit={submit} noValidate>
      <label>Date<input type="date" name="date" max={localToday()} value={fields.date} onChange={change} disabled={busy}/></label>
      <label>Time slot<select name="slot" value={fields.slot} onChange={change} disabled={busy}>{Object.entries(slots).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Glucose (mg/dl)<input name="value" type="number" inputMode="numeric" min="40" max="600" step="1" placeholder="e.g. 108" value={fields.value} onChange={change} disabled={busy}/></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : '+ Add reading'}</button>
    </form>
    <p className="muted small">One reading per time slot, up to four readings per day.</p>
  </section>
}
