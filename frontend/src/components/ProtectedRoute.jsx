import { useSyncExternalStore } from 'react'
import { Navigate } from 'react-router-dom'
import { getSessionSnapshot, subscribeToSession } from '../auth.js'

function ProtectedRoute({ children, role }) {
  const storedSession = useSyncExternalStore(
    subscribeToSession,
    getSessionSnapshot,
    () => null
  )
  const session = storedSession ? JSON.parse(storedSession) : null
  if (!session?.token) return <Navigate to="/login" replace />
  if (role && session.user?.role !== role) {
    return <Navigate to={session.user?.role === 'admin' ? '/admin' : '/dashboard'} replace />
  }
  return children
}

export default ProtectedRoute
