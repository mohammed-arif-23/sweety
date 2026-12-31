import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { pathToFileURL } from 'node:url'
import { createPool } from './db.js'
import { authRoutes, authenticate, publicUser } from './auth.js'
import { readingRoutes } from './readings.js'
import { reportRoutes } from './reports.js'

export function createApp(pool, secret, { logging = true, authLimit = 40 } = {}) {
  if (!secret || secret.length < 32 || secret === 'replace-with-a-long-random-secret') {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 characters')
  }

  const app = express()
  app.disable('x-powered-by')
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
  app.use((req, res, next) => {
    const started = Date.now()
    res.set('Cache-Control', 'no-store')
    if (logging) {
      res.on('finish', () => {
        console.log(req.method, req.path, res.statusCode, Date.now() - started + 'ms')
      })
    }
    next()
  })
  app.use(express.json({ limit: '16kb' }))

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authLimit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Try again in 15 minutes.' }
  })

  authRoutes(app, pool, secret, limiter)

  app.use('/api', authenticate(pool, secret))
  app.get('/api/me', (req, res) => res.json(publicUser(req.user)))
  readingRoutes(app, pool)
  reportRoutes(app, pool)

  app.use((req, res) => res.status(404).json({ message: 'Route not found.' }))
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500
    if (status === 500 && logging) console.error('Request failed:', error.code || error.name)
    const message = status === 500
      ? 'Something went wrong. Please try again.'
      : error.type === 'entity.parse.failed'
        ? 'Invalid JSON.'
        : error.message
    res.status(status).json({ message })
  })

  return app
}

async function start() {
  const pool = createPool()
  try {
    const app = createApp(pool, process.env.JWT_SECRET)
    const port = Number(process.env.PORT || 4000)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
    await pool.query('SELECT 1')
    const server = app.listen(port, () => console.log('Sweety API listening on port ' + port))
    server.once('error', async error => {
      console.error('Server startup failed:', error.code || error.message)
      await pool.end()
      process.exitCode = 1
    })

    function shutdown() {
      server.close(async error => {
        await pool.end()
        process.exit(error ? 1 : 0)
      })
    }

    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
  } catch (error) {
    await pool.end()
    throw error
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch(error => {
    console.error('Server startup failed:', error.code || error.message)
    process.exitCode = 1
  })
}
