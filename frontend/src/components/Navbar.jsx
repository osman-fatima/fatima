import { useSyncExternalStore } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { clearSession, getSessionSnapshot, subscribeToSession } from '../auth.js'

const navLinks = [
  { path: '/', label: 'Home' },
  { path: '/about', label: 'About' },
  { path: '/services', label: 'Services' },
  { path: '/contact', label: 'Book Now' },
]

function Navbar() {
  const navigate = useNavigate()
  const storedSession = useSyncExternalStore(
    subscribeToSession,
    getSessionSnapshot,
    () => null
  )
  const session = storedSession ? JSON.parse(storedSession) : null
  const dashboardLink = session?.user?.role === 'admin'
    ? { path: '/admin', label: 'Admin' }
    : session
      ? { path: '/dashboard', label: 'My Account' }
      : { path: '/login', label: 'Login' }

  return (
    <header className="app-navbar">
      <div className="brand">I Nailed It</div>
      <nav>
        <ul className="nav-list">
          {[...navLinks, dashboardLink].map((link) => (
            <li key={link.path}>
              <NavLink
                to={link.path}
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
              >
                {link.label}
              </NavLink>
            </li>
          ))}
          {session && (
            <li>
              <button
                className="nav-link nav-logout"
                type="button"
                onClick={() => {
                  clearSession()
                  navigate('/login')
                }}
              >
                Sign out
              </button>
            </li>
          )}
        </ul>
      </nav>
    </header>
  )
}

export default Navbar
