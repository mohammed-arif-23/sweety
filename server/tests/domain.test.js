import test from 'node:test'
import assert from 'node:assert/strict'
import { validateReading, validateDate, pagination } from '../readings.js'
import { reportRanges, summarize } from '../reports.js'

test('valid readings and boundaries', () => {
  for (const value of [40, 600, '105']) {
    assert.equal(validateReading({ date: '2026-12-01', slot: 'morning', value }, '2026-12-31').value, Number(value))
  }
})

test('reject invalid values, slots and dates', () => {
  for (const value of [39, 601, 50.5, '', null, true]) {
    assert.throws(() => validateReading({ date: '2026-12-01', slot: 'morning', value }, '2026-12-31'), { status: 400 })
  }
  assert.throws(() => validateReading({ date: '2026-12-01', slot: 'snack', value: 100 }, '2026-12-31'), { status: 400 })
  assert.throws(() => validateDate('2026-02-30', '2026-12-31'), { status: 400 })
  assert.throws(() => validateDate('2027-01-01', '2026-12-31'), { status: 400 })
})

test('previous month and year boundary', () => {
  assert.deepEqual(reportRanges('2026-01-12', '2026-12-31'), {
    daily: { from: '2026-01-12', to: '2026-01-12' },
    monthToDate: { from: '2026-01-01', to: '2026-01-12' },
    monthly: { from: '2025-12-01', to: '2025-12-31' }
  })
  assert.equal(reportRanges('2024-03-01', '2026-12-31').monthly.to, '2024-02-29')
})

test('empty reports and one decimal rounding', () => {
  assert.deepEqual(summarize([]), { highest: null, lowest: null, average: null, count: 0 })
  assert.deepEqual(summarize([{ value: 100 }, { value: 101 }, { value: 103 }]), { highest: 103, lowest: 100, average: 101.3, count: 3 })
})

test('pagination bounds', () => {
  assert.deepEqual(pagination({ page: '2', limit: '20' }), { page: 2, limit: 20, offset: 20 })
  assert.throws(() => pagination({ limit: '101' }), { status: 400 })
  assert.throws(() => pagination({ page: '0' }), { status: 400 })
})
