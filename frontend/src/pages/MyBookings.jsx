import { AlertCircle, ArrowRight, CalendarDays, LoaderCircle, MapPin, RefreshCw, Ticket, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { formatEventDate, formatPrice } from '../data/events'
import { getApiErrorMessage } from '../services/api'
import { cancelBooking, listMyBookings } from '../services/bookingService'
import { listMyPayments } from '../services/paymentService'

export default function MyBookings() {
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paymentError, setPaymentError] = useState('')
  const [actionError, setActionError] = useState('')
  const [cancellingId, setCancellingId] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setPaymentError('')

    async function loadBookings() {
      try {
        const [bookingResult, paymentResult] = await Promise.allSettled([
          listMyBookings(),
          listMyPayments(),
        ])
        if (!active) return
        if (bookingResult.status === 'rejected') {
          setError(getApiErrorMessage(bookingResult.reason, 'Could not load your bookings.'))
          return
        }
        setBookings(bookingResult.value)
        if (paymentResult.status === 'fulfilled') {
          setPayments(paymentResult.value)
        } else {
          setPaymentError(getApiErrorMessage(paymentResult.reason, 'Payment statuses are temporarily unavailable.'))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadBookings().catch((loadError) => {
      if (active) setError(getApiErrorMessage(loadError, 'Could not load your bookings.'))
    })
    return () => { active = false }
  }, [retry])

  const paymentsByBooking = useMemo(
    () => new Map(payments.map((entry) => [entry.booking_id, entry.payment])),
    [payments]
  )

  async function handleCancel(bookingId) {
    setCancellingId(bookingId)
    setActionError('')
    try {
      const updated = await cancelBooking(bookingId)
      setBookings((current) => current.map((booking) => booking.id === bookingId ? updated : booking))
      toast.success('Pending booking cancelled and tickets restored.')
    } catch (requestError) {
      const message = requestError?.response?.status === 401
        ? 'Your session is no longer valid. Sign in again to manage bookings.'
        : getApiErrorMessage(requestError, 'We could not cancel this booking.')
      setActionError(message)
    } finally {
      setCancellingId('')
    }
  }

  return (
    <div className="my-bookings-page page-width">
      <section className="my-bookings-heading">
        <span className="eyebrow"><span className="eyebrow-dot" /> Your TicketRush space</span>
        <h1>Your <span className="gradient-text">bookings.</span></h1>
        <p>Track reservations, demo payment outcomes, and event details in one place.</p>
      </section>

      {loading ? (
        <div className="booking-list-state" role="status"><LoaderCircle className="spin" size={25} /> Loading your bookings…</div>
      ) : error ? (
        <div className="booking-list-state booking-list-error">
          <AlertCircle size={25} /><h2>Bookings are unavailable</h2><p>{error}</p>
          <button className="button-secondary" type="button" onClick={() => setRetry((value) => value + 1)}><RefreshCw size={15} /> Try again</button>
        </div>
      ) : bookings.length === 0 ? (
        <div className="booking-list-state">
          <Ticket size={27} /><h2>No bookings yet</h2><p>Your confirmed and pending event reservations will appear here.</p>
          <Link className="button-primary" to="/events">Explore events <ArrowRight size={16} /></Link>
        </div>
      ) : (
        <>
          {paymentError && <div className="payment-status-warning" role="status"><AlertCircle size={16} /> Booking history loaded, but {paymentError.toLowerCase()}</div>}
          {actionError && <p className="inline-error" role="alert">{actionError}</p>}
          <section className="booking-list" aria-label="Your bookings">
            {bookings.map((booking) => {
              const payment = paymentsByBooking.get(booking.id)
              const isPending = booking.status === 'PENDING'
              return (
                <article className="my-booking-card" key={booking.id}>
                  <div className="my-booking-card-main">
                    <span className="event-category">{booking.event_title ? 'EVENT BOOKING' : 'EVENT DETAILS UNAVAILABLE'}</span>
                    <h2>{booking.event_title || 'Event no longer listed'}</h2>
                    <div className="booking-card-facts">
                      <span><CalendarDays size={15} /> {formatEventDate(booking.event_date)}</span>
                      <span><MapPin size={15} /> {booking.venue ? `${booking.venue}${booking.city ? `, ${booking.city}` : ''}` : 'Venue unavailable'}</span>
                      <span><Ticket size={15} /> {booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'}</span>
                    </div>
                    <span className="booking-id-label">Booking ID <code>{booking.id}</code></span>
                  </div>
                  <div className="my-booking-card-side">
                    <strong className="my-booking-total">{formatPrice(booking.total_amount)}</strong>
                    <div className="booking-status-pair">
                      <span className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status}</span>
                      <span className={`status-pill ${payment ? `status-${payment.status.toLowerCase()}` : paymentError ? 'status-neutral' : 'status-neutral'}`}>
                        {payment?.status || (paymentError ? 'UNKNOWN' : 'NOT STARTED')}
                      </span>
                    </div>
                    <Link className="button-secondary" to={`/checkout/${booking.id}`}>
                      {booking.status === 'CONFIRMED' ? 'View confirmation' : 'Details & payment'} <ArrowRight size={15} />
                    </Link>
                    {isPending && (
                      <button className="button-quiet cancel-booking-button" type="button" disabled={cancellingId === booking.id} onClick={() => handleCancel(booking.id)}>
                        {cancellingId === booking.id ? <LoaderCircle className="spin" size={15} /> : <XCircle size={15} />}
                        {cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        </>
      )}
    </div>
  )
}
