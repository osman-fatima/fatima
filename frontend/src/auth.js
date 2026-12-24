const SESSION_KEY = 'i-nailed-it-session'

export function getSession() {
  const stored = getSessionSnapshot()
  return stored ? JSON.parse(stored) : null
}

export function getSessionSnapshot() {
  return localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY)
}

export function subscribeToSession(listener) {
  window.addEventListener('authchange', listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener('authchange', listener)
    window.removeEventListener('storage', listener)
  }
}

export function saveSession(session, remember = false) {
  const storage = remember ? localStorage : sessionStorage
  const otherStorage = remember ? sessionStorage : localStorage
  storage.setItem(SESSION_KEY, JSON.stringify(session))
  otherStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event('authchange'))
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event('authchange'))
}

export async function apiRequest(path, options = {}) {
  const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '')
  const session = getSession()
  const headers = new Headers(options.headers || {})
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (session?.token) headers.set('Authorization', `Bearer ${session.token}`)

  let response
  try {
    response = await fetch(`${apiUrl}${path}`, { ...options, headers })
  } catch {
    throw new Error('Unable to reach the server. Please try again in a moment.')
  }
  if (response.status === 204) return null

  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401) clearSession()
    throw new Error(result.message || 'The request could not be completed.')
  }
  return result
}
