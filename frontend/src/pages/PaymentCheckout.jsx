import { AlertCircle, ArrowLeft, BadgeCheck, CalendarDays, MapPin, ShieldCheck, Ticket, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageLoader } from '../components/ProtectedRoute'
import { formatEventDate, formatPrice } from '../data/events'
import { getApiErrorMessage } from '../services/api'
import { getBooking } from '../services/bookingService'
import { getPaymentForBooking, simulatePayment } from '../services/paymentService'

function makeIdempotencyKey() {
  return globalThis.crypto?.randomUUID?.()
    || `payment-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function PaymentCheckout() {
  const { bookingId } = useParams()
  const [booking, setBooking] = useState(null)
  const [payment, setPayment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [submitting, setSubmitting] = useState('')
  const [retry, setRetry] = useState(0)
  const idempotencyKeys = useRef(new Map())

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    Promise.all([
      getBooking(bookingId),
      getPaymentForBooking(bookingId),
    ])
      .then(([bookingResult, paymentResult]) => {
        if (!active) return
        setBooking(bookingResult)
        setPayment(paymentResult.payment)
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Could not load this booking.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [bookingId, retry])

  async function handleSimulation(outcome) {
    setActionError('')
    setSubmitting(outcome)
    let key = idempotencyKeys.current.get(outcome)
    if (!key) {
      key = makeIdempotencyKey()
      idempotencyKeys.current.set(outcome, key)
    }

    try {
      const result = await simulatePayment({
        booking_id: bookingId,
        outcome,
      }, key)
      idempotencyKeys.current.delete(outcome)
      setPayment(result.payment)
      setBooking((current) => ({
        ...current,
        status: result.booking.status,
        total_amount: result.booking.total_amount,
      }))
      if (result.payment.status === 'SUCCESS' && result.booking.status === 'CONFIRMED') {
        toast.success('Booking confirmed by the Payment Service.')
      } else {
        toast.error('Demo payment failed. No payment was taken; you may retry or cancel.')
      }
    } catch (requestError) {
      if (requestError?.response) idempotencyKeys.current.delete(outcome)
      const message = requestError?.response?.status === 401
        ? 'Your session is no longer valid. Sign in again to continue.'
        : getApiErrorMessage(requestError, 'The payment service could not process this simulation.')
      setActionError(message)
    } finally {
      setSubmitting('')
    }
  }

  if (loading) return <PageLoader label="Loading your booking…" />

  if (error || !booking) {
    return (
      <section className="full-page-state page-width">
        <AlertCircle size={30} />
        <h1>Booking details unavailable</h1>
        <p>{error || 'This booking could not be found.'}</p>
        <div className="state-actions">
          <button className="button-secondary" type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
          <Link className="button-primary" to="/my-bookings">My bookings</Link>
        </div>
      </section>
    )
  }

  const confirmed = booking.status === 'CONFIRMED' && payment?.status === 'SUCCESS'
  const cancelled = booking.status === 'CANCELLED'
  const canSimulate = booking.status === 'PENDING'

  return (
    <div className="checkout-page page-width">
      <Link className="back-link" to="/my-bookings"><ArrowLeft size={16} /> My bookings</Link>

      {confirmed ? (
        <section className="confirmation-card">
          <div className="confirmation-check"><BadgeCheck size={33} /></div>
          <span className="eyebrow">Demo payment successful</span>
          <h1>Your plans are <span className="gradient-text">confirmed.</span></h1>
          <p className="confirmation-lead">The Payment Service confirmed this simulated payment. No real money was charged.</p>
          <div className="confirmation-details">
            <div><span>Booking ID</span><strong className="mono-value">{booking.id}</strong></div>
            <div><span>Event</span><strong>{booking.event_title || 'Event details unavailable'}</strong></div>
            <div><span>Date</span><strong>{formatEventDate(booking.event_date)}</strong></div>
            <div><span>Venue</span><strong>{booking.venue ? `${booking.venue}${booking.city ? `, ${booking.city}` : ''}` : 'Unavailable'}</strong></div>
            <div><span>Tickets</span><strong>{booking.quantity}</strong></div>
            <div><span>Total paid (simulated)</span><strong>{formatPrice(payment.amount)}</strong></div>
            <div><span>Payment status</span><strong className="status-pill status-success">{payment.status}</strong></div>
            <div><span>Booking status</span><strong className="status-pill status-success">{booking.status}</strong></div>
          </div>
          <div className="demo-payment-disclaimer"><ShieldCheck size={16} /> DEMO ONLY — this is not a real payment or receipt.</div>
          <Link className="button-primary confirmation-action" to="/my-bookings">View my bookings</Link>
        </section>
      ) : (
        <section className="checkout-layout">
          <div className="checkout-main">
            <span className="eyebrow"><Ticket size={14} /> Booking summary</span>
            <h1>{booking.event_title || 'Your event booking'}</h1>
            <p className="checkout-intro">Review your reservation, then choose a payment simulation outcome.</p>
            <div className="checkout-event-facts">
              <div><CalendarDays size={17} /><span>{formatEventDate(booking.event_date)}</span></div>
              <div><MapPin size={17} /><span>{booking.venue ? `${booking.venue}${booking.city ? `, ${booking.city}` : ''}` : 'Venue unavailable'}</span></div>
              <div><Ticket size={17} /><span>{booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'}</span></div>
            </div>
            <div className="checkout-booking-id"><span>Booking ID</span><strong className="mono-value">{booking.id}</strong></div>

            {cancelled ? (
              <div className="checkout-state checkout-state-neutral"><TriangleAlert size={18} /><div><strong>Booking cancelled</strong><span>Cancelled reservations cannot be paid. Browse events to make a new booking.</span></div></div>
            ) : payment?.status === 'FAILED' ? (
              <div className="checkout-state checkout-state-failed"><AlertCircle size={18} /><div><strong>Demo payment failed</strong><span>No payment was taken. Your booking remains pending; you can retry or cancel it.</span></div></div>
            ) : payment?.status === 'PENDING' ? (
              <div className="checkout-state checkout-state-neutral"><AlertCircle size={18} /><div><strong>Payment pending</strong><span>Check My Bookings for the latest payment status.</span></div></div>
            ) : null}

            {actionError && <p className="inline-error" role="alert">{actionError}</p>}
            {canSimulate && (
              <div className="simulation-options">
                <p className="simulation-label">Choose a demo outcome</p>
                <button className="button-primary" type="button" disabled={Boolean(submitting)} onClick={() => handleSimulation('SUCCESS')}>
                  {submitting === 'SUCCESS' ? 'Simulating…' : 'Simulate successful payment'}
                </button>
                <button className="button-secondary" type="button" disabled={Boolean(submitting)} onClick={() => handleSimulation('FAILED')}>
                  {submitting === 'FAILED' ? 'Simulating…' : 'Simulate failed payment'}
                </button>
              </div>
            )}
            <div className="demo-payment-disclaimer"><ShieldCheck size={16} /> DEMO / SIMULATED PAYMENT — no card details, payment credentials, or real charge.</div>
          </div>

          <aside className="checkout-total-card">
            <span className="eyebrow">Order total</span>
            <strong className="checkout-total">{formatPrice(booking.total_amount)}</strong>
            <div><span>Tickets</span><strong>{booking.quantity}</strong></div>
            <div><span>Booking status</span><strong className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status}</strong></div>
            <div><span>Latest payment</span><strong className={`status-pill ${payment ? `status-${payment.status.toLowerCase()}` : 'status-neutral'}`}>{payment?.status || 'NOT STARTED'}</strong></div>
            {payment?.transaction_reference && <small className="mono-value">{payment.transaction_reference}</small>}
            {!canSimulate && <Link className="button-secondary checkout-total-link" to="/events">Browse events</Link>}
          </aside>
        </section>
      )}
    </div>
  )
}
