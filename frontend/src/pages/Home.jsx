import { ArrowRight, ArrowUpRight, CalendarDays, Clapperboard, Music2, Search, ShieldCheck, Theater, Ticket, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import EventCard, { EventCardSkeleton } from '../components/EventCard'
import { categories } from '../data/events'
import { getApiErrorMessage } from '../services/api'
import { listEvents } from '../services/catalogService'

const categoryIcons = {
  Movies: Clapperboard,
  Concerts: Music2,
  Sports: Trophy,
  Theatre: Theater,
}

export default function Home() {
  const [query, setQuery] = useState('')
  const [events, setEvents] = useState([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [eventsError, setEventsError] = useState('')
  const [retry, setRetry] = useState(0)
  const navigate = useNavigate()
  const featured = events.slice(0, 4)
  const moreEvents = events.slice(4, 8)

  useEffect(() => {
    let active = true
    setLoadingEvents(true)
    setEventsError('')
    listEvents({ limit: 8 })
      .then(({ data }) => {
        if (active) setEvents(data.events)
      })
      .catch((error) => {
        if (active) setEventsError(getApiErrorMessage(error, 'Could not load events.'))
      })
      .finally(() => {
        if (active) setLoadingEvents(false)
      })
    return () => { active = false }
  }, [retry])

  function searchEvents(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    navigate(`/events${params.size ? `?${params}` : ''}`)
  }

  return (
    <>
      <section className="hero-section page-width">
        <div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> Find your next live moment</span>
          <h1>Make room for<br /><span className="gradient-text">something memorable.</span></h1>
          <p>From a favourite band to a big match, discover local events and make plans worth looking forward to.</p>
          <form className="hero-search" onSubmit={searchEvents} role="search">
            <Search size={19} />
            <label className="sr-only" htmlFor="event-search">Search events, artists or venues</label>
            <input id="event-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search events, artists, venues…" />
            <button type="submit" aria-label="Search events"><ArrowRight size={19} /></button>
          </form>
          <div className="hero-trust"><ShieldCheck size={15} /> Live listings and availability from the TicketRush catalog</div>
          <div className="hero-actions">
            <Link className="button-primary" to="/events">Explore events <ArrowRight size={16} /></Link>
            <span className="hero-note">Live event data <span /> Protected reservations</span>
          </div>
        </div>
        <div className="hero-visual">
          <img
            className="hero-main-image"
            src="https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1500&q=90"
            alt="Concert audience enjoying a live show"
          />
          <div className="hero-image-shade" />
          <div className="hero-caption">
            <div className="hero-caption-icon"><Ticket size={17} /></div>
            <div><span>YOUR NEXT NIGHT OUT</span><strong>Start with something live.</strong></div>
            <ArrowUpRight size={19} />
          </div>
        </div>
      </section>

      <section className="category-section page-width" aria-labelledby="category-title">
        <div className="section-intro">
          <div><span className="eyebrow">Pick your mood</span><h2 className="section-heading" id="category-title">What are you <span className="gradient-text">in for?</span></h2></div>
          <Link className="text-link" to="/events">See all categories <ArrowRight size={16} /></Link>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => {
            const Icon = categoryIcons[category.name]
            return (
              <Link className={`category-card category-tone-${index}`} key={category.name} to={`/events?category=${encodeURIComponent(category.name)}`}>
                <span className="category-icon"><Icon size={21} /></span>
                <span className="category-label"><strong>{category.label || category.name}</strong><small>{category.description}</small></span>
                <ArrowUpRight className="category-arrow" size={17} />
              </Link>
            )
          })}
        </div>
      </section>

      <section className="events-section page-width" aria-labelledby="featured-title">
        <div className="section-intro">
          <div><span className="eyebrow"><span className="eyebrow-dot" /> From the live catalog</span><h2 className="section-heading" id="featured-title">Featured <span className="gradient-text">events.</span></h2></div>
          <Link className="text-link" to="/events">Explore events <ArrowRight size={16} /></Link>
        </div>
        <p className="section-copy section-note">Upcoming experiences currently listed in the TicketRush catalog.</p>
        {loadingEvents ? <div className="event-grid">{Array.from({ length: 4 }, (_, index) => <EventCardSkeleton key={index} />)}</div> : null}
        {!loadingEvents && eventsError ? <div className="empty-events"><p>{eventsError}</p><button className="button-secondary" type="button" onClick={() => { setLoadingEvents(true); setRetry((value) => value + 1) }}>Try again</button></div> : null}
        {!loadingEvents && !eventsError && featured.length > 0 ? <div className="event-grid">{featured.map((event) => <EventCard key={event.id} event={event} />)}</div> : null}
        {!loadingEvents && !eventsError && featured.length === 0 ? <div className="empty-events"><p>No events are listed yet.</p></div> : null}
      </section>

      <section className="why-section page-width" aria-labelledby="why-title">
        <div className="why-intro">
          <span className="eyebrow">A better way to make plans</span>
          <h2 className="section-heading" id="why-title">Thoughtful from discovery <span className="gradient-text">to the door.</span></h2>
        </div>
        <div className="why-grid">
          <article className="why-item">
            <span className="why-icon"><CalendarDays size={20} /></span>
            <h3>Current event details</h3>
            <p>Explore event dates, venues and ticket availability provided by the live catalog.</p>
          </article>
          <article className="why-item">
            <span className="why-icon"><Ticket size={20} /></span>
            <h3>Reservations that respect inventory</h3>
            <p>Ticket quantities are checked and reserved by the booking service when you book.</p>
          </article>
          <article className="why-item">
            <span className="why-icon"><ShieldCheck size={20} /></span>
            <h3>Clear demo checkout</h3>
            <p>Payment outcomes are labeled as simulations. No card details or real charges.</p>
          </article>
        </div>
      </section>

      <section className="trending-section page-width" aria-labelledby="more-events-title">
        <div className="section-intro">
          <div><span className="eyebrow">Keep exploring</span><h2 className="section-heading" id="more-events-title">More events, <span className="gradient-text">more plans.</span></h2></div>
          <Link className="text-link" to="/events">View all <ArrowRight size={16} /></Link>
        </div>
        {moreEvents.length > 0 && <div className="event-grid">{moreEvents.map((event) => <EventCard key={event.id} event={event} />)}</div>}
      </section>

      <section className="home-bottom-cta page-width">
        <div><span className="eyebrow">Your next plan starts here</span><h2>Find an event that<br /><span className="gradient-text">feels like you.</span></h2></div>
        <Link className="button-primary" to="/events">Explore all events <ArrowRight size={16} /></Link>
      </section>
    </>
  )
}
