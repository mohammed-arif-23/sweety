export async function api(path, { token, method = 'GET', body, signal } = {}) {
  const response = await fetch('/api' + path, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal
  })

  if (response.status === 204) return
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const error = new Error(data?.message || 'Could not complete the request. Please try again.')
    error.status = response.status
    throw error
  }
  return data
}
