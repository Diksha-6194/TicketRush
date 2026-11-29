import { ArrowLeft, ArrowRight, CalendarDays, MapPin, ShieldCheck, Ticket } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import EventArtwork from '../components/EventArtwork'
import { PageLoader } from '../components/ProtectedRoute'
import { formatEventDate, formatPrice } from '../data/events'
import { useAuth } from '../context/AuthContext'
import { getApiErrorMessage } from '../services/api'
import { createBooking } from '../services/bookingService'
import { getEvent } from '../services/catalogService'

function makeIdempotencyKey() {
  return globalThis.crypto?.randomUUID?.()
    || `booking-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function EventDetails() {
  const { eventId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const [event, setEvent] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [retry, setRetry] = useState(0)
  const bookingKey = useRef(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    getEvent(eventId)
      .then(({ data }) => {
        if (active) setEvent(data.event)
      })
      .catch((error) => {
        if (active) setLoadError(getApiErrorMessage(error, 'Could not load this event.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [eventId, retry])

  async function handleBooking(eventSubmit) {
    eventSubmit.preventDefault()
    const ticketCount = Number(quantity)
    if (!Number.isSafeInteger(ticketCount) || ticketCount < 1 || ticketCount > event.available_tickets) {
      setBookingError('Choose a quantity within the current ticket availability.')
      return
    }

    setBookingError('')
    setSubmitting(true)
    if (
      !bookingKey.current
      || bookingKey.current.eventId !== event.id
      || bookingKey.current.quantity !== ticketCount
    ) {
      bookingKey.current = {
        key: makeIdempotencyKey(),
        eventId: event.id,
        quantity: ticketCount,
      }
    }
    try {
      const result = await createBooking({
        event_id: event.id,
        quantity: ticketCount,
      }, bookingKey.current.key)
      if (!result.success || !result.booking?.id) {
        throw new Error('The server did not confirm the booking.')
      }
      bookingKey.current = null
      toast.success('Tickets reserved. Complete the demo payment to confirm.')
      navigate(`/checkout/${result.booking.id}`)
    } catch (error) {
      if (error?.response) bookingKey.current = null
      const message = error?.response?.status === 401
        ? 'Your session is no longer valid. Sign in again before booking.'
        : getApiErrorMessage(error, 'We could not reserve these tickets.')
      setBookingError(message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <PageLoader label="Loading event details…" />

  if (loadError || !event) {
    return (
      <section className="full-page-state page-width">
        <h1>We couldn’t load this event</h1>
        <p>{loadError || 'This event may no longer be available.'}</p>
        <div className="state-actions">
          <button className="button-secondary" type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
          <Link className="button-primary" to="/events">Browse events</Link>
        </div>
      </section>
    )
  }

  const ticketCount = Number(quantity) || 0
  const total = Number(event.price) * ticketCount
  const available = Number(event.available_tickets)
  const quantityValid = Number.isSafeInteger(ticketCount) && ticketCount >= 1 && ticketCount <= available

  return (
    <div className="event-detail-page page-width">
      <Link className="back-link" to="/events"><ArrowLeft size={16} /> Back to events</Link>
      <section className="event-detail-layout">
        <div className="event-detail-art">
          <EventArtwork event={event} className="event-detail-image" />
          <span className="event-detail-category">{event.category}</span>
        </div>

        <div className="event-detail-content">
          <span className="eyebrow"><span className="eyebrow-dot" /> Live from the Catalog</span>
          <h1>{event.title}</h1>
          <p className="event-description">{event.description}</p>
          <div className="event-facts">
            <div><CalendarDays size={18} /><span>{formatEventDate(event.event_date)}</span></div>
            <div><MapPin size={18} /><span>{event.venue}, {event.city}</span></div>
            <div><Ticket size={18} /><span>{available} tickets available</span></div>
          </div>

          <form className="booking-panel" onSubmit={handleBooking}>
            <div className="booking-price-line">
              <span>Price per ticket</span>
              <strong>{formatPrice(event.price)}</strong>
            </div>
            <label className="booking-quantity-label" htmlFor="ticket-quantity">Tickets</label>
            <div className="booking-quantity-row">
              <input
                id="ticket-quantity"
                type="number"
                min="1"
                max={available}
                step="1"
                value={quantity}
                onChange={(inputEvent) => setQuantity(inputEvent.target.value === '' ? '' : Number(inputEvent.target.value))}
                disabled={available < 1 || submitting}
              />
              <span>{available < 1 ? 'Sold out' : `${available} available`}</span>
            </div>
            <div className="booking-total-line">
              <span>Total</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            {bookingError && <p className="inline-error" role="alert">{bookingError}</p>}
            {available < 1 ? (
              <button className="button-primary booking-submit" type="button" disabled>Sold out</button>
            ) : isAuthenticated ? (
              <button className="button-primary booking-submit" type="submit" disabled={!quantityValid || submitting}>
                {submitting ? 'Reserving tickets…' : 'Reserve tickets'} <ArrowRight size={17} />
              </button>
            ) : (
              <Link className="button-primary booking-submit" to="/login" state={{ from: location }}>
                Sign in to book <ArrowRight size={17} />
              </Link>
            )}
            <p className="booking-demo-note"><ShieldCheck size={14} /> Reservation only. Payment is a clearly labeled demo simulation.</p>
          </form>
        </div>
      </section>
    </div>
  )
}
