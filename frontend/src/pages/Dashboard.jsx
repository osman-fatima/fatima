import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest, getSession } from '../auth.js'

function formatDate(date) {
  return new Date(`${String(date).slice(0, 10)}T00:00:00`).toLocaleDateString()
}

function requestAppointments() {
  return apiRequest('/appointments')
}

function Dashboard() {
  const [appointments, setAppointments] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const session = getSession()

  const loadAppointments = useCallback(async () => {
    try {
      const result = await requestAppointments()
      setError('')
      setAppointments(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    requestAppointments()
      .then((result) => {
        if (active) setAppointments(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function cancelAppointment(id) {
    setError('')
    try {
      await apiRequest(`/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      })
      await loadAppointments()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="page dashboard-page">
      <div className="section-block">
        <p className="eyebrow">Your account</p>
        <h1>Welcome, {session?.user?.fullName}</h1>
        <p>Review your appointment requests and their latest status.</p>
      </div>
      <div className="dashboard-toolbar">
        <h2>Your appointments</h2>
        <Link className="button primary-button" to="/contact">Book an appointment</Link>
      </div>
      {error && <p className="dashboard-error" role="alert">{error}</p>}
      {loading && <p role="status">Loading appointments...</p>}
      {!loading && !appointments.length && (
        <div className="dashboard-empty">
          <p>You do not have any appointments yet.</p>
          <Link to="/contact">Request your first visit</Link>
        </div>
      )}
      <div className="appointment-list">
        {appointments.map((appointment) => (
          <article className="appointment-card" key={appointment.id}>
            <div className="appointment-card-heading">
              <div>
                <p className="eyebrow">Appointment #{appointment.id}</p>
                <h3>{formatDate(appointment.appointment_date)}</h3>
              </div>
              <span className={`status-badge status-${appointment.status}`}>
                {appointment.status}
              </span>
            </div>
            <p>
              Services: {appointment.services.map((service) => service.label).join(', ')}
            </p>
            {appointment.extras.length > 0 && (
              <p>Extras: {appointment.extras.map((extra) => extra.label).join(', ')}</p>
            )}
            <p>Total: ${Number(appointment.total_price).toFixed(2)}</p>
            {appointment.note && <p>Note: {appointment.note}</p>}
            {!['completed', 'cancelled'].includes(appointment.status) && (
              <button
                className="button secondary-button"
                onClick={() => cancelAppointment(appointment.id)}
                type="button"
              >
                Cancel request
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

export default Dashboard
