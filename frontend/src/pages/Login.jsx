import { Eye, EyeOff, LockKeyhole, Mail, Ticket } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import AuthLayout from '../components/AuthLayout'
import { useAuth } from '../context/AuthContext'
import { getApiErrorMessage } from '../services/api'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const registered = location.state?.registered
  const destination = location.state?.from?.pathname || '/dashboard'

  async function handleSubmit(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      toast.error('Enter your email and password to continue.')
      return
    }

    setSubmitting(true)
    try {
      await signIn({ email: email.trim(), password })
      toast.success('Welcome back. Let’s find your next experience.')
      navigate(destination, { replace: true })
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not sign you in. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="The good stuff"
      highlight="is waiting."
      description="Your next favourite memory might be one night away. Sign in to pick up where you left off."
      footer={<p className="auth-footnote">New to TicketRush? <Link to="/signup">Create an account <span>→</span></Link></p>}
    >
      <div className="form-heading">
        <span className="form-icon"><Ticket size={19} /></span>
        <div><h2>Sign in</h2><p>Enter your details to continue.</p></div>
      </div>
      {registered && <div className="inline-success" role="status">Your account is ready. Sign in to continue.</div>}
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="form-label" htmlFor="login-email">Email address</label>
        <div className="input-wrap">
          <Mail size={17} />
          <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        </div>
        <div className="form-label-row"><label className="form-label" htmlFor="login-password">Password</label></div>
        <div className="input-wrap">
          <LockKeyhole size={17} />
          <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" />
          <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        <button className="button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? <span className="button-spinner" /> : null}
          {submitting ? 'Signing you in…' : 'Sign in'}
          {!submitting && <span className="submit-arrow">→</span>}
        </button>
        <p className="form-security"><LockKeyhole size={13} /> Your password is sent securely to the TicketRush Auth Service.</p>
      </form>
    </AuthLayout>
  )
}
