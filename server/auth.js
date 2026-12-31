import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

export function authRoutes(app, pool, secret, limiter) {
  function session(user) {
    const token = jwt.sign({ sub: String(user.id) }, secret, {
      algorithm: 'HS256', expiresIn: '8h'
    })
    return { user: publicUser(user), token }
  }

  app.post('/api/auth/register', limiter, async (req, res) => {
    const { name, email, password } = req.body || {}
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
      fail(400, 'Enter a name of 1–100 characters.')
    }
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      fail(400, 'Please enter a valid email.')
    }
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      fail(400, 'Password must have at least 8 characters and at most 72 bytes.')
    }
    const hash = await bcrypt.hash(password, 12)
    try {
      const { rows } = await pool.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, role',
        [name.trim(), email.trim().toLowerCase(), hash]
      )
      res.status(201).json(session(rows[0]))
    } catch (error) {
      if (error.code === '23505') fail(409, 'An account with this email already exists.')
      throw error
    }
  })

  app.post('/api/auth/login', limiter, async (req, res) => {
    const { email, password } = req.body || {}
    if (typeof email !== 'string' || typeof password !== 'string' || Buffer.byteLength(password) > 72) {
      fail(400, 'Enter your email and password.')
    }
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email.trim().toLowerCase()])
    const user = rows[0]
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      fail(401, 'Incorrect email or password.')
    }
    res.json(session(user))
  })
}

export function authenticate(pool, secret) {
  return async (req, res, next) => {
    const match = /^Bearer (\S+)$/.exec(req.get('Authorization') || '')
    if (!match) fail(401, 'Please log in.')
    let id
    try {
      const payload = jwt.verify(match[1], secret, { algorithms: ['HS256'] })
      id = Number(payload.sub)
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new Error('Invalid token')
    } catch {
      fail(401, 'Invalid or expired session. Please log in again.')
    }
    const { rows } = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [id])
    if (!rows.length) fail(401, 'Account not found.')
    req.user = rows[0]
    next()
  }
}
