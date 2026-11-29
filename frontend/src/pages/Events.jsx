import { Search, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import EventCard, { EventCardSkeleton } from '../components/EventCard'
import { categories } from '../data/events'
import { getApiErrorMessage } from '../services/api'
import { listEvents } from '../services/catalogService'

export default function Events() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [city, setCity] = useState('')
  const [order, setOrder] = useState('asc')
  const [page, setPage] = useState(1)
  const [events, setEvents] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const selectedCategory = searchParams.get('category') || 'All'

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setLoading(true)
      setError('')
      listEvents({
        page,
        limit: 9,
        ...(query.trim() && { search: query.trim() }),
        ...(city.trim() && { city: city.trim() }),
        ...(selectedCategory !== 'All' && { category: selectedCategory }),
        order,
      })
        .then(({ data }) => {
          if (!active) return
          setEvents(data.events)
          setPagination(data.pagination)
        })
        .catch((requestError) => {
          if (active) setError(getApiErrorMessage(requestError, 'Could not load events.'))
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [city, order, page, query, retry, selectedCategory])

  function chooseCategory(category) {
    const next = new URLSearchParams(searchParams)
    if (category === 'All') next.delete('category')
    else next.set('category', category)
    setSearchParams(next)
    setPage(1)
  }

  return (
    <div className="events-page page-width">
      <section className="events-heading">
        <span className="eyebrow"><span className="eyebrow-dot" /> Live from the Catalog</span>
        <h1>Find your next <span className="gradient-text">out-of-office.</span></h1>
        <p>Discover upcoming concerts, cinema, match nights, theatre and more.</p>
        <div className="sample-notice"><span className="sample-notice-mark">i</span><span><strong>Live catalog:</strong> Browse current ticket availability, reserve seats, and complete a clearly labeled payment simulation.</span></div>
      </section>

      <section className="events-toolbar" aria-label="Filter events">
        <label className="events-search">
          <Search size={18} />
          <span className="sr-only">Search event titles</span>
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search event titles…" />
        </label>
        <label className="events-search">
          <span className="sr-only">Filter by city</span>
          <input value={city} onChange={(event) => { setCity(event.target.value); setPage(1) }} placeholder="Filter by city…" />
        </label>
        <label className="filter-label">
          <SlidersHorizontal size={15} />
          <span className="sr-only">Sort by event date</span>
          <select value={order} onChange={(event) => { setOrder(event.target.value); setPage(1) }}>
            <option value="asc">Soonest first</option>
            <option value="desc">Latest first</option>
          </select>
        </label>
        <div className="filter-list">
          {['All', ...categories.map((category) => category.name)].map((category) => (
            <button
              className={`filter-chip${selectedCategory === category ? ' filter-chip-active' : ''}`}
              key={category}
              type="button"
              onClick={() => chooseCategory(category)}
              aria-pressed={selectedCategory === category}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      <section className="events-results">
        <div className="results-heading">
          <h2>{selectedCategory === 'All' ? 'Find your next experience' : `${selectedCategory} picks`}</h2>
          <span>{pagination ? `${pagination.total} ${pagination.total === 1 ? 'event' : 'events'}` : ''}</span>
        </div>
        {loading ? (
          <div className="event-grid" aria-label="Loading events">
            {Array.from({ length: 6 }, (_, index) => <EventCardSkeleton key={index} />)}
          </div>
        ) : error ? (
          <div className="empty-events">
            <h3>Events are temporarily unavailable</h3>
            <p>{error}</p>
            <button className="button-secondary" type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
          </div>
        ) : events.length > 0 ? (
          <div className="event-grid">
            {events.map((event) => <EventCard event={event} key={event.id} />)}
          </div>
        ) : (
          <div className="empty-events">
            <Search size={24} />
            <h3>No events found</h3>
            <p>Try a different search or category.</p>
            <button className="button-secondary" type="button" onClick={() => { setQuery(''); setCity(''); chooseCategory('All') }}>Clear filters</button>
          </div>
        )}
        {!loading && !error && pagination?.totalPages > 1 && (
          <div className="pagination-controls">
            <button className="button-secondary" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <button className="button-secondary" type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        )}
      </section>
    </div>
  )
}
