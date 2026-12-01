import { ArrowUpRight, Compass, Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-width footer-main">
        <div className="footer-brand-block">
          <Link className="brand" to="/">
            <span className="brand-mark"><Ticket size={20} /></span>
            <span>ticket<span className="brand-light">rush</span></span>
          </Link>
          <p>Make room for the moments<br />you’ll talk about tomorrow.</p>
        </div>
        <div className="footer-links">
          <span className="footer-heading">Explore</span>
          <Link to="/events">All events <ArrowUpRight size={13} /></Link>
          <Link to="/events?category=Concerts">Concerts <ArrowUpRight size={13} /></Link>
          <Link to="/events?category=Movies">Movies <ArrowUpRight size={13} /></Link>
          <a href="/image-credits.html">Image credits <ArrowUpRight size={13} /></a>
        </div>
        <div className="footer-links">
          <span className="footer-heading">Your account</span>
          <Link to="/login">Log in <ArrowUpRight size={13} /></Link>
          <Link to="/signup">Create account <ArrowUpRight size={13} /></Link>
        </div>
        <div className="footer-note">
          <span className="sample-pill"><span /> Live catalog</span>
          <p>Event details and ticket availability come from the TicketRush catalog.</p>
          <Link className="footer-social" to="/events" aria-label="Explore events">
            <Compass size={17} />
          </Link>
        </div>
      </div>
      <div className="page-width footer-bottom">
        <span>© 2026 TicketRush. Built for the moments that matter.</span>
        <span>Made for live, made for you.</span>
      </div>
    </footer>
  )
}
