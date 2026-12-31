import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { createPool } from '../db.js'
import { createApp } from '../index.js'
import { today } from '../readings.js'

test('authentication, reading ownership, validation, reports and doctor access', async () => {
  const url = process.env.TEST_DATABASE_URL
  assert.ok(url, 'TEST_DATABASE_URL must point to a disposable test database')
  assert.notEqual(url, process.env.DATABASE_URL, 'Use a separate database for integration checks')
  const pool = createPool(url)
  const suffix = randomUUID()
  const emails = ['patient', 'other', 'doctor'].map(role => role + '-' + suffix + '@example.test')
  const secret = randomUUID() + randomUUID()
  const app = request(createApp(pool, secret, { logging: false }))
  const password = 'TestPassword123!'
  const date = today()
  const body = { date, slot: 'morning', value: 105 }
  const auth = token => 'Bearer ' + token

  try {
    await pool.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'))
    const register = async (email, name) => {
      const response = await app.post('/api/auth/register').send({ email, name, password }).expect(201)
      return response.body
    }
    const patient = await register(emails[0], 'Patient')
    const other = await register(emails[1], 'Other')
    const doctor = await register(emails[2], 'Doctor')
    await pool.query("UPDATE users SET role = 'doctor' WHERE id = $1", [doctor.user.id])
    await pool.query('INSERT INTO doctor_patients (doctor_id, patient_id) VALUES ($1, $2)', [doctor.user.id, patient.user.id])
    await app.post('/api/auth/register').send({ name: 'Duplicate', email: emails[0], password }).expect(409)
    await app.post('/api/auth/login').send({ email: emails[0], password: 'incorrect' }).expect(401)
    await app.post('/api/auth/login').send({ email: emails[0], password }).expect(200)
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [patient.user.id])
    assert.notEqual(rows[0].password_hash, password)
    await app.get('/api/readings').expect(401)
    const created = await app.post('/api/readings').set('Authorization', auth(patient.token)).send(body).expect(201)
    await app.post('/api/readings').set('Authorization', auth(patient.token)).send(body).expect(409)
    await app.post('/api/readings').set('Authorization', auth(patient.token)).send({ ...body, value: 601 }).expect(400)
    await app.put('/api/readings/' + created.body.id).set('Authorization', auth(other.token)).send(body).expect(404)
    await app.delete('/api/readings/' + created.body.id).set('Authorization', auth(other.token)).expect(404)
    await app.put('/api/readings/' + created.body.id).set('Authorization', auth(patient.token)).send({ ...body, value: 110 }).expect(200)
    const list = await app.get('/api/readings?page=1&limit=1').set('Authorization', auth(patient.token)).expect(200)
    assert.equal(list.body.total, 1)
    assert.equal(list.body.readings[0].value, 110)
    const reports = await app.get('/api/reports').query({ date }).set('Authorization', auth(patient.token)).expect(200)
    assert.equal(reports.body.daily.average, 110)
    await app.get('/api/reports').query({ date, patientId: other.user.id }).set('Authorization', auth(patient.token)).expect(403)
    const patients = await app.get('/api/patients').set('Authorization', auth(doctor.token)).expect(200)
    assert.deepEqual(patients.body.map(user => user.id), [patient.user.id])
    await app.get('/api/reports').query({ date, patientId: patient.user.id }).set('Authorization', auth(doctor.token)).expect(200)
    await app.get('/api/reports').query({ date, patientId: other.user.id }).set('Authorization', auth(doctor.token)).expect(403)
    await app.post('/api/readings').set('Authorization', auth(doctor.token)).send(body).expect(403)
    await app.delete('/api/readings/' + created.body.id).set('Authorization', auth(patient.token)).expect(204)
    const empty = await app.get('/api/reports').query({ date }).set('Authorization', auth(patient.token)).expect(200)
    assert.equal(empty.body.daily.count, 0)
  } finally {
    try {
      await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [emails])
    } finally {
      await pool.end()
    }
  }
})
