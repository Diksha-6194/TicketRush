import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import AuthLayout from '../components/AuthLayout'
import { signup } from '../services/authService'
import { getApiErrorMessage } from '../services/api'

export default function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    if (!name.trim() || name.trim().length > 100) {
      toast.error('Enter your name (up to 100 characters).')
      return
    }
    if (Array.from(password).length < 8) {
      toast.error('Your password needs at least 8 characters.')
      return
    }
    if (new TextEncoder().encode(password).length > 72) {
      toast.error('Your password must be no more than 72 UTF-8 bytes.')
      return
    }
    if (password !== confirmPassword) {
      toast.error('Those passwords don’t match yet.')
      return
    }

    setSubmitting(true)
    try {
      const result = await signup({ name: name.trim(), email: email.trim(), password })
      if (!result.success || !result.user?.id) {
        throw new Error('The server did not confirm the account creation.')
      }
      toast.success('Your account is ready. Sign in to continue.')
      navigate('/login', { replace: true, state: { registered: true } })
    } catch (error) {
      const message = error?.response?.status === 409
        ? 'An account with this email already exists. Try signing in instead.'
        : getApiErrorMessage(error, 'We could not create your account. Please try again.')
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Your story starts here"
      title="More life."
      highlight="Less scrolling."
      description="Create an account, keep your details close, and get ready for the nights you’ll remember."
      footer={<p className="auth-footnote">Already have an account? <Link to="/login">Sign in <span>→</span></Link></p>}
    >
      <div className="form-heading">
        <span className="form-icon"><UserRound size={19} /></span>
        <div><h2>Create your account</h2><p>It only takes a moment.</p></div>
      </div>
      <form className="auth-form signup-form" onSubmit={handleSubmit}>
        <label className="form-label" htmlFor="signup-name">Full name</label>
        <div className="input-wrap">
          <UserRound size={17} />
          <input id="signup-name" type="text" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="How should we call you?" />
        </div>
        <label className="form-label" htmlFor="signup-email">Email address</label>
        <div className="input-wrap">
          <Mail size={17} />
          <input id="signup-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        </div>
        <label className="form-label" htmlFor="signup-password">Password</label>
        <div className="input-wrap">
          <LockKeyhole size={17} />
          <input id="signup-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
          <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        <label className="form-label" htmlFor="signup-confirm">Confirm password</label>
        <div className="input-wrap">
          <LockKeyhole size={17} />
          <input id="signup-confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Type it one more time" />
        </div>
        <p className="password-hint">Use 8+ characters. Passwords are never stored in your browser.</p>
        <button className="button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? <span className="button-spinner" /> : null}
          {submitting ? 'Creating your account…' : 'Create account'}
          {!submitting && <ArrowRight size={17} />}
        </button>
        <p className="form-security"><LockKeyhole size={13} /> Your password is securely hashed by the Auth Service.</p>
      </form>
    </AuthLayout>
  )
}
