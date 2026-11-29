import { AlertCircle, LoaderCircle, RefreshCw } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function PageLoader({ label = 'Loading TicketRush…' }) {
  return (
    <div className="full-page-state" role="status">
      <LoaderCircle className="spin" size={28} />
      <span>{label}</span>
    </div>
  )
}

export default function ProtectedRoute() {
  const { status, isAuthenticated, retrySession, sessionError } = useAuth()
  const location = useLocation()

  if (status === 'checking') {
    return <PageLoader label="Checking your session…" />
  }

  if (status === 'unavailable') {
    return (
      <section className="full-page-state session-unavailable">
        <AlertCircle size={30} />
        <h1>We can’t verify your session</h1>
        <p>{sessionError || 'The account service is temporarily unavailable.'}</p>
        <button className="button-primary" type="button" onClick={retrySession}>
          <RefreshCw size={16} /> Try again
        </button>
      </section>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
