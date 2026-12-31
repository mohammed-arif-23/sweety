import { today, validateDate, positiveId } from './readings.js'

export function reportRanges(date, maxDate = today()) {
  validateDate(date, maxDate)
  const first = date.slice(0, 7) + '-01'
  const previousEnd = new Date(first + 'T00:00:00Z')
  previousEnd.setUTCDate(0)
  const end = previousEnd.toISOString().slice(0, 10)

  return {
    daily: { from: date, to: date },
    monthToDate: { from: first, to: date },
    monthly: { from: end.slice(0, 7) + '-01', to: end }
  }
}

export function summarize(readings) {
  if (!readings.length) {
    return { highest: null, lowest: null, average: null, count: 0 }
  }
  const values = readings.map(reading => Number(reading.value))
  const sum = values.reduce((total, value) => total + value, 0)
  return {
    highest: Math.max(...values),
    lowest: Math.min(...values),
    average: Math.round(sum / values.length * 10) / 10,
    count: values.length
  }
}

function forbidden(message) {
  throw Object.assign(new Error(message), { status: 403 })
}

async function reportOwner(req, pool) {
  if (req.user.role === 'patient') {
    if (req.query.patientId !== undefined && positiveId(req.query.patientId) !== req.user.id) {
      forbidden('You can only view your own reports.')
    }
    return req.user.id
  }
  if (req.user.role !== 'doctor') forbidden('Access denied.')
  const patientId = positiveId(req.query.patientId)
  const { rowCount } = await pool.query(
    "SELECT 1 FROM doctor_patients dp JOIN users u ON u.id = dp.patient_id WHERE dp.doctor_id = $1 AND dp.patient_id = $2 AND u.role = 'patient'",
    [req.user.id, patientId]
  )
  if (!rowCount) forbidden('This patient is not assigned to you.')
  return patientId
}

export function reportRoutes(app, pool) {
  app.get('/api/patients', async (req, res) => {
    if (req.user.role !== 'doctor') forbidden('Doctor access required.')
    const { rows } = await pool.query(
      "SELECT u.id, u.name, u.email FROM doctor_patients dp JOIN users u ON u.id = dp.patient_id WHERE dp.doctor_id = $1 AND u.role = 'patient' ORDER BY u.name, u.id",
      [req.user.id]
    )
    res.json(rows)
  })

  app.get('/api/reports', async (req, res) => {
    const ranges = reportRanges(req.query.date ?? today())
    const patientId = await reportOwner(req, pool)
    const { rows } = await pool.query(
      "SELECT id, reading_date::text AS date, slot, value FROM readings WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3 ORDER BY reading_date, CASE slot WHEN 'morning' THEN 1 WHEN 'breakfast' THEN 2 WHEN 'lunch' THEN 3 ELSE 4 END",
      [patientId, ranges.monthly.from, ranges.monthToDate.to]
    )

    const reports = Object.fromEntries(Object.entries(ranges).map(([key, range]) => {
      const readings = rows.filter(reading => reading.date >= range.from && reading.date <= range.to)
      return [key, { ...range, ...summarize(readings), readings }]
    }))

    res.json(reports)
  })
}
