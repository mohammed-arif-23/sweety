const slots = {
  morning: 'Morning (fasting)',
  breakfast: 'After breakfast',
  lunch: 'After lunch',
  dinner: 'After dinner'
}

const fields = 'id, reading_date::text AS date, slot, value'
const order = "reading_date DESC, CASE slot WHEN 'morning' THEN 1 WHEN 'breakfast' THEN 2 WHEN 'lunch' THEN 3 ELSE 4 END, id"

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

export function today(timeZone = process.env.APP_TIME_ZONE || 'Asia/Kolkata') {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date())
  const get = type => parts.find(part => part.type === type).value
  return get('year') + '-' + get('month') + '-' + get('day')
}

export function validateDate(date, maxDate = today()) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) {
    fail(400, 'Please enter a valid date.')
  }
  const parsed = new Date(date + 'T00:00:00Z')
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    fail(400, 'Please enter a valid date.')
  }
  if (date > maxDate) fail(400, 'Date cannot be in the future.')
  return date
}

export function validateReading(input = {}, maxDate = today()) {
  const { date, slot, value } = input || {}
  if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
    fail(400, 'Please enter a glucose value.')
  }
  if (!['number', 'string'].includes(typeof value) ||
      (typeof value === 'string' && !/^\d+$/.test(value.trim())) ||
      !Number.isInteger(Number(value)) || Number(value) < 40 || Number(value) > 600) {
    fail(400, 'Value must be a whole number between 40 and 600 mg/dl.')
  }
  if (typeof slot !== 'string' || !Object.hasOwn(slots, slot)) {
    fail(400, 'Please choose a valid time slot.')
  }
  return { date: validateDate(date, maxDate), slot, value: Number(value) }
}

export function positiveId(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) fail(400, 'Invalid ID.')
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) fail(400, 'Invalid ID.')
  return id
}

function patientOnly(req, res, next) {
  if (req.user.role !== 'patient') fail(403, 'Doctors can view assigned patient reports only.')
  next()
}

function duplicate(error, slot) {
  if (error.code === '23505') {
    fail(409, 'You already have a reading for ' + slots[slot] + ' on this date.')
  }
  throw error
}

export function pagination(query = {}) {
  function integer(value, fallback, max) {
    if (value === undefined) return fallback
    if (typeof value !== 'string' || !/^\d+$/.test(value)) fail(400, 'Invalid pagination parameters.')
    const number = Number(value)
    if (!Number.isSafeInteger(number) || number < 1 || number > max) fail(400, 'Invalid pagination parameters.')
    return number
  }
  const page = integer(query.page, 1, 1000000)
  const limit = integer(query.limit, 20, 100)
  return { page, limit, offset: (page - 1) * limit }
}

export function readingRoutes(app, pool) {
  app.get('/api/readings', patientOnly, async (req, res) => {
    const { page, limit, offset } = pagination(req.query)
    const { rows } = await pool.query(
      'SELECT ' + fields + ', count(*) OVER()::int AS total FROM readings WHERE user_id = $1 ORDER BY ' + order + ' LIMIT $2 OFFSET $3',
      [req.user.id, limit, offset]
    )
    const total = rows.length ? rows[0].total : Number((await pool.query(
      'SELECT count(*) FROM readings WHERE user_id = $1', [req.user.id]
    )).rows[0].count)
    res.json({ readings: rows.map(({ total, ...reading }) => reading), page, limit, total, totalPages: Math.ceil(total / limit) })
  })

  app.post('/api/readings', patientOnly, async (req, res) => {
    const { date, slot, value } = validateReading(req.body)
    const { rows } = await pool.query(
      'SELECT slot FROM readings WHERE user_id = $1 AND reading_date = $2',
      [req.user.id, date]
    )
    if (rows.some(row => row.slot === slot)) {
      fail(409, 'You already have a reading for ' + slots[slot] + ' on this date.')
    }
    if (rows.length >= 4) fail(409, 'You can add only 4 readings per day.')
    try {
      const result = await pool.query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4) RETURNING ' + fields,
        [req.user.id, date, slot, value]
      )
      res.status(201).json(result.rows[0])
    } catch (error) {
      duplicate(error, slot)
    }
  })

  app.put('/api/readings/:id', patientOnly, async (req, res) => {
    const id = positiveId(req.params.id)
    const { date, slot, value } = validateReading(req.body)
    try {
      const { rows } = await pool.query(
        'UPDATE readings SET reading_date = $1, slot = $2, value = $3 WHERE id = $4 AND user_id = $5 RETURNING ' + fields,
        [date, slot, value, id, req.user.id]
      )
      if (!rows.length) fail(404, 'Reading not found.')
      res.json(rows[0])
    } catch (error) {
      duplicate(error, slot)
    }
  })

  app.delete('/api/readings/:id', patientOnly, async (req, res) => {
    const id = positiveId(req.params.id)
    const result = await pool.query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    )
    if (!result.rowCount) fail(404, 'Reading not found.')
    res.status(204).end()
  })
}
