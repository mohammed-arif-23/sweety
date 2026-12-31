export const slots = {
  morning: 'Morning (fasting)',
  breakfast: 'After breakfast',
  lunch: 'After lunch',
  dinner: 'After dinner'
}

export function localToday() {
  const date = new Date()
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function displayDate(date) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  })
}
