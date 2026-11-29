import { useState } from 'react'
import { ArrowUpRight, LogOut, Menu, Ticket, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'

const linkClass = ({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, isAuthenticated, signOut } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    signOut()
    setMenuOpen(false)
    toast.success('You have been signed out.')
    navigate('/')
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header className="site-header">
      <div className="page-width header-inner">
        <Link className="brand" to="/" aria-label="TicketRush home" onClick={closeMenu}>
          <span className="brand-mark"><Ticket size={21} strokeWidth={2.2} /></span>
          <span>ticket<span className="brand-light">rush</span></span>
        </Link>

        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>

        <nav className={`main-nav${menuOpen ? ' main-nav-open' : ''}`} aria-label="Main navigation">
          <div className="nav-links">
            <NavLink className={linkClass} end to="/" onClick={closeMenu}>Home</NavLink>
            <NavLink className={linkClass} to="/events" onClick={closeMenu}>Explore events</NavLink>
            <NavLink className={linkClass} to="/my-bookings" onClick={closeMenu}>My bookings</NavLink>
          </div>
          <div className="nav-actions">
            {isAuthenticated ? (
              <>
                <NavLink className="nav-user" to="/dashboard" onClick={closeMenu} aria-label="View profile">
                  <span className="avatar-mini">{user?.name?.slice(0, 1)?.toUpperCase() || 'T'}</span>
                  <span className="nav-user-name">{user?.name?.split(' ')[0] || 'Profile'}</span>
                </NavLink>
                <button className="button-quiet nav-logout" type="button" onClick={handleLogout}>
                  <LogOut size={15} /> <span>Log out</span>
                </button>
              </>
            ) : (
              <>
                <Link className="nav-login" to="/login" onClick={closeMenu}>Log in</Link>
                <Link className="button-primary nav-signup" to="/signup" onClick={closeMenu}>
                  Create account <ArrowUpRight size={16} />
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  )
}
