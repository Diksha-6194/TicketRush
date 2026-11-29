import { ArrowUpRight, CalendarDays, Clock3, Fingerprint, Mail, ShieldCheck, Sparkles, Ticket, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function formatCreatedAt(value) {
  if (!value) return 'Not provided'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not provided'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

export default function Dashboard() {
  const { user, signOut } = useAuth()
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there'
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'TR'

  return (
    <div className="dashboard-page page-width">
      <section className="dashboard-welcome">
        <div className="welcome-orb welcome-orb-one" /><div className="welcome-orb welcome-orb-two" />
        <div className="welcome-content">
          <span className="eyebrow"><Sparkles size={14} /> Your TicketRush space</span>
          <h1>Good to see you,<br /><span className="gradient-text">{firstName}.</span></h1>
          <p>Your next favourite memory is out there. Browse live events and keep every reservation close.</p>
        </div>
        <div className="welcome-stamp"><span><Ticket size={25} /></span><small>MEMBER<br />PROFILE</small></div>
      </section>

      <section className="dashboard-grid">
        <article className="profile-card">
          <div className="dashboard-card-heading">
            <div><span className="eyebrow">Account details</span><h2>Your profile</h2></div>
            <span className="verified-badge"><ShieldCheck size={14} /> Authenticated</span>
          </div>
          <div className="profile-summary">
            <div className="profile-avatar">{initials}</div>
            <div><h3>{user?.name}</h3><span>{user?.email}</span></div>
          </div>
          <dl className="profile-fields">
            <div><dt><UserRound size={15} /> Full name</dt><dd>{user?.name}</dd></div>
            <div><dt><Mail size={15} /> Email address</dt><dd>{user?.email}</dd></div>
            <div><dt><Fingerprint size={15} /> User ID</dt><dd className="user-id">{user?.id}</dd></div>
            <div><dt><CalendarDays size={15} /> Member since</dt><dd>{formatCreatedAt(user?.created_at)}</dd></div>
          </dl>
          <button className="button-quiet dashboard-signout" type="button" onClick={signOut}>Sign out <ArrowUpRight size={15} /></button>
        </article>

        <div className="dashboard-side">
          <article className="booking-coming-card">
            <div className="coming-icon"><Ticket size={20} /></div>
            <span className="coming-label">YOUR TICKETS</span>
            <h2>Your plans,<br />all together.</h2>
            <p>Review event details, booking status, payment simulations, and cancel eligible pending reservations.</p>
            <Link className="button-secondary" to="/my-bookings">View my bookings <ArrowUpRight size={15} /></Link>
          </article>
          <article className="dashboard-status-card">
            <div className="status-icon"><Clock3 size={17} /></div>
            <div><strong>Demo payments only</strong><span>Payment outcomes are simulated; no real charge or payment gateway is connected.</span></div>
          </article>
        </div>
      </section>

      <section className="dashboard-note">
        <span><Sparkles size={17} /></span>
        <p><strong>This is your real account.</strong> Profile information above is fetched from the TicketRush Auth Service—not sample data.</p>
      </section>
    </div>
  )
}
