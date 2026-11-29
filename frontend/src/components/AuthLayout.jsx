import { ArrowLeft, CalendarDays, ShieldCheck, Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function AuthLayout({ eyebrow, title, highlight, description, children, footer }) {
  return (
    <div className="auth-page page-width">
      <aside className="auth-story">
        <div className="auth-story-top">
          <Link className="brand" to="/">
            <span className="brand-mark"><Ticket size={20} /></span>
            <span>ticket<span className="brand-light">rush</span></span>
          </Link>
          <Link className="auth-back" to="/"><ArrowLeft size={15} /> Back to home</Link>
        </div>
        <div className="auth-story-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> Your next story awaits</span>
          <h1>{title}<br /><span className="gradient-text">{highlight}</span></h1>
          <p>{description}</p>
        </div>
        <div className="auth-benefits">
          <div><CalendarDays size={17} /><span>Discover current events and details</span></div>
          <div><Ticket size={17} /><span>Reserve tickets against live availability</span></div>
          <div><ShieldCheck size={17} /><span>See clear booking and demo payment status</span></div>
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-form-wrap">
          <span className="auth-eyebrow">{eyebrow}</span>
          {children}
          {footer}
        </div>
      </section>
    </div>
  )
}
