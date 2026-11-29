import { ArrowUpRight, CalendarDays, MapPin, Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'
import EventArtwork from './EventArtwork'
import { formatEventDate, formatPrice } from '../data/events'

export default function EventCard({ event, compact = false }) {
  return (
    <article className={`event-card${compact ? ' event-card-compact' : ''}`}>
      <div className="event-image-wrap">
        <EventArtwork event={event} className="event-image" />
      </div>
      <div className="event-card-body">
        <div className="event-meta-top">
          <span className="event-category">{event.category}</span>
          <span className="event-city">{event.city}</span>
        </div>
        <h3>{event.title}</h3>
        <div className="event-detail"><CalendarDays size={15} /><span>{formatEventDate(event.event_date)}</span></div>
        <div className="event-detail"><MapPin size={15} /><span>{event.venue}</span></div>
        <div className="event-detail"><Ticket size={15} /><span>{event.available_tickets} tickets available</span></div>
        <div className="event-card-bottom">
          <div>
            <span className="price-label">Starting from</span>
            <strong>{formatPrice(event.price)}</strong>
          </div>
          {event.available_tickets < 1 ? (
            <span className="card-arrow card-arrow-disabled" aria-label={`${event.title} is sold out`}>Sold out</span>
          ) : (
            <Link className="card-arrow" to={`/events/${event.id}`} aria-label={`View and book ${event.title}`}>
              <ArrowUpRight size={19} />
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

export function EventCardSkeleton() {
  return (
    <article className="event-card event-card-skeleton" aria-hidden="true">
      <div className="event-image-wrap skeleton" />
      <div className="event-card-body">
        <span className="skeleton skeleton-line skeleton-short" />
        <span className="skeleton skeleton-line skeleton-title" />
        <span className="skeleton skeleton-line" />
        <span className="skeleton skeleton-line skeleton-medium" />
        <span className="skeleton skeleton-line skeleton-short" />
      </div>
    </article>
  )
}
