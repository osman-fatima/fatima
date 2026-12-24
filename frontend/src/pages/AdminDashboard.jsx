import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../auth.js'

const statuses = ['requested', 'confirmed', 'completed', 'cancelled']

function formatDate(date) {
  return new Date(`${String(date).slice(0, 10)}T00:00:00`).toLocaleDateString()
}

function requestDashboardData() {
  return Promise.all([
    apiRequest('/admin/overview'),
    apiRequest('/admin/users'),
    apiRequest('/appointments'),
  ])
}

function AdminDashboard() {
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [appointments, setAppointments] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadDashboard = useCallback(async () => {
    try {
      const [dashboardData, customerData, appointmentData] = await requestDashboardData()
      setError('')
      setOverview(dashboardData)
      setUsers(customerData)
      setAppointments(appointmentData)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    requestDashboardData()
      .then(([dashboardData, customerData, appointmentData]) => {
        if (active) {
          setOverview(dashboardData)
          setUsers(customerData)
          setAppointments(appointmentData)
        }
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

  async function updateStatus(id, status) {
    setError('')
    try {
      await apiRequest(`/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function deleteAppointment(id) {
    if (!window.confirm(`Delete appointment #${id}? This cannot be undone.`)) return
    setError('')
    try {
      await apiRequest(`/appointments/${id}`, { method: 'DELETE' })
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="page dashboard-page">
      <div className="section-block">
        <p className="eyebrow">Administration</p>
        <h1>Admin dashboard</h1>
        <p>Manage appointment requests and view customer accounts.</p>
      </div>
      {error && <p className="dashboard-error" role="alert">{error}</p>}
      {loading && <p role="status">Loading dashboard...</p>}
      {overview && (
        <>
          <div className="admin-stat-grid">
            <article className="admin-stat-card">
              <span>Appointments</span><strong>{overview.stats.appointments || 0}</strong>
            </article>
            <article className="admin-stat-card">
              <span>Awaiting confirmation</span><strong>{overview.stats.requested || 0}</strong>
            </article>
            <article className="admin-stat-card">
              <span>Confirmed</span><strong>{overview.stats.confirmed || 0}</strong>
            </article>
            <article className="admin-stat-card">
              <span>Customers</span><strong>{overview.stats.customers || 0}</strong>
            </article>
          </div>
          <h2>All appointments</h2>
          {!appointments.length && (
            <div className="dashboard-empty">No appointments have been requested yet.</div>
          )}
          <div className="appointment-list">
            {appointments.map((appointment) => (
              <article className="appointment-card" key={appointment.id}>
                <div className="appointment-card-heading">
                  <div>
                    <p className="eyebrow">
                      #{appointment.id} · {appointment.customer_name}
                    </p>
                    <h3>{formatDate(appointment.appointment_date)}</h3>
                    <p>{appointment.email} · {appointment.phone}</p>
                  </div>
                  <strong>${Number(appointment.total_price).toFixed(2)}</strong>
                </div>
                <p>Services: {appointment.services.map((service) => service.label).join(', ')}</p>
                {appointment.extras.length > 0 && (
                  <p>Extras: {appointment.extras.map((extra) => extra.label).join(', ')}</p>
                )}
                {appointment.note && <p>Note: {appointment.note}</p>}
                <label className="admin-status-field">
                  Status
                  <select
                    value={appointment.status}
                    onChange={(event) => updateStatus(appointment.id, event.target.value)}
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="button secondary-button"
                  onClick={() => deleteAppointment(appointment.id)}
                  type="button"
                >
                  Delete appointment
                </button>
              </article>
            ))}
          </div>
          <section className="customer-section">
            <h2>Customers</h2>
            <div className="customer-list">
              {users.map((user) => (
                <article className="customer-row" key={user.id}>
                  <strong>{user.fullName}</strong>
                  <span>{user.email}</span>
                  <span>{user.phone || 'No phone provided'}</span>
                  <span>{user.role}</span>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  )
}

export default AdminDashboard
