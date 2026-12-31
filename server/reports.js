import { today, validateDate } from './readings.js'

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

export function reportRoutes(app, pool) {
  app.get('/api/reports', async (req, res) => {
    if (req.user.role !== 'patient' || req.query.patientId !== undefined) {
      throw Object.assign(new Error('You can only view your own reports.'), { status: 403 })
    }

    const ranges = reportRanges(req.query.date ?? today())
    const { rows } = await pool.query(
      "SELECT id, reading_date::text AS date, slot, value FROM readings WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3 ORDER BY reading_date, CASE slot WHEN 'morning' THEN 1 WHEN 'breakfast' THEN 2 WHEN 'lunch' THEN 3 ELSE 4 END",
      [req.user.id, ranges.monthly.from, ranges.monthToDate.to]
    )

    const reports = Object.fromEntries(Object.entries(ranges).map(([key, range]) => {
      const readings = rows.filter(reading => reading.date >= range.from && reading.date <= range.to)
      return [key, { ...range, ...summarize(readings), readings }]
    }))

    res.json(reports)
  })
}
