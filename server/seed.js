import bcrypt from 'bcrypt'
import { createPool } from './db.js'
import { today } from './readings.js'

const pool = createPool()
const password = 'SweetyDemo123!'
const accounts = [
  { name: 'Demo Patient', email: 'patient@example.test', role: 'patient' },
  { name: 'Demo Doctor', email: 'doctor@example.test', role: 'doctor' },
  { name: 'Demo Other Patient', email: 'other@example.test', role: 'patient' }
]

async function seed() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const hash = await bcrypt.hash(password, 12)
    const ids = {}
    for (const account of accounts) {
      const { rows } = await client.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role RETURNING id',
        [account.name, account.email, hash, account.role]
      )
      ids[account.email] = rows[0].id
    }

    const patientId = ids['patient@example.test']
    const doctorId = ids['doctor@example.test']
    await client.query('INSERT INTO doctor_patients (doctor_id, patient_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [doctorId, patientId])
    const date = new Date(today() + 'T00:00:00Z')
    const slots = ['morning', 'breakfast', 'lunch', 'dinner']
    for (let day = 0; day < 62; day++) {
      const key = date.toISOString().slice(0, 10)
      for (let i = 0; i < slots.length; i++) {
        const value = 92 + i * 13 + ((day * 7 + i * 5) % 23)
        await client.query(
          'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, reading_date, slot) DO NOTHING',
          [patientId, key, slots[i], value]
        )
      }
      date.setUTCDate(date.getUTCDate() - 1)
    }
    await client.query('COMMIT')
    console.log('Synthetic demo accounts and readings are ready.')
    console.log('Patient: patient@example.test | Doctor: doctor@example.test')
    console.log('Demo password: ' + password)
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

try {
  await seed()
} finally {
  await pool.end()
}
