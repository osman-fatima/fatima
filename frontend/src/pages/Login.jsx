import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest, saveSession } from '../auth.js'

function Login() {
  const navigate = useNavigate()
  const assetBase = import.meta.env.BASE_URL
  const [showPassword, setShowPassword] = useState(false)
  const [isSignUp, setIsSignUp] = useState(false)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const endpoint = isSignUp ? '/auth/signup' : '/auth/login'
      const session = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(isSignUp
          ? { fullName, phone, email, password }
          : { email, password }),
      })
      saveSession(session, remember)
      navigate(session.user.role === 'admin' ? '/admin' : '/dashboard', { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Unable to connect to the server.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="login-page" aria-labelledby="login-title">
      <div className="login-card">
        <div className="login-brand" aria-label="I Nailed It">
          <span className="login-brand-mark">IN</span>
          <span>I NAILED IT</span>
        </div>

        <div className="login-heading">
          <p className="eyebrow">{isSignUp ? 'Join us' : 'Welcome back'}</p>
          <h1 id="login-title">
            {isSignUp ? 'Create your account' : 'Sign in to your account'}
          </h1>
          <p>
            {isSignUp
              ? 'Create an account to manage your appointments.'
              : 'Manage your appointments and enjoy a smoother visit.'}
          </p>
        </div>

        <form
          key={isSignUp ? 'signup' : 'signin'}
          className="login-form"
          onSubmit={handleSubmit}
        >
          {isSignUp && (
            <>
              <label className="login-field">
                <span>Full name</span>
                <input
                  type="text"
                  name="fullName"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={120}
                  required
                />
              </label>
              <label className="login-field">
                <span>Phone number <small>(optional)</small></span>
                <input
                  type="tel"
                  name="phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+1 555 123 4567"
                  autoComplete="tel"
                  maxLength={32}
                />
              </label>
            </>
          )}

          <label className="login-field">
            <span>Email address</span>
            <input
              id="email"
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="username"
              maxLength={254}
              required
            />
          </label>

          <label className="login-field">
            <span>Password</span>
            <span className="password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                name="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                required
                minLength={8}
                maxLength={128}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>

          {!isSignUp && (
            <label className="remember-row">
              <input
                type="checkbox"
                name="remember"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              <span>Remember me on this device</span>
            </label>
          )}

          <button type="submit" className="login-submit" disabled={isSubmitting}>
            {isSubmitting
              ? 'Please wait...'
              : isSignUp
                ? 'Create account'
                : 'Sign in'}
          </button>

          {error && <p className="login-error" role="alert">{error}</p>}
        </form>

        <p className="login-footer-copy">
          {isSignUp ? 'Already have an account?' : 'New to I Nailed It?'}{' '}
          <button
            type="button"
            className="login-mode-toggle"
            onClick={() => {
              setIsSignUp((current) => !current)
              setError('')
            }}
          >
            {isSignUp ? 'Sign in' : 'Sign up'}
          </button>
          {!isSignUp && (
            <> or <Link to="/contact">book an appointment</Link></>
          )}
        </p>
      </div>

      <aside className="login-visual" aria-label="Nail art inspiration">
        <img src={`${assetBase}nails1.jpeg`} alt="Elegant manicure" />
        <div className="login-visual-overlay">
          <p>Self-care looks good on you.</p>
          <span>Beautiful nails, one appointment at a time.</span>
        </div>
      </aside>
    </section>
  )
}

export default Login
