import { Clapperboard, Music2, Theater, Ticket, Trophy } from 'lucide-react'
import { useState } from 'react'

const categoryIcons = {
  concert: Music2,
  concerts: Music2,
  sports: Trophy,
  theatre: Theater,
  movie: Clapperboard,
  movies: Clapperboard,
}

function categoryKey(category) {
  return String(category || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

export default function EventArtwork({ event, className = '' }) {
  const [failedPosterUrl, setFailedPosterUrl] = useState('')

  if (event.poster_url && event.poster_url !== failedPosterUrl) {
    return (
      <img
        className={`event-art-image ${className}`}
        src={event.poster_url}
        alt={event.title}
        loading="lazy"
        onError={() => setFailedPosterUrl(event.poster_url)}
      />
    )
  }

  const key = categoryKey(event.category)
  const Icon = categoryIcons[key] || Ticket

  return (
    <div className={`event-art-fallback event-art-${key} ${className}`} role="img" aria-label={`${event.category} event artwork`}>
      <span className="event-art-kicker">TICKETRUSH · LIVE</span>
      <Icon className="event-art-icon" strokeWidth={1.4} aria-hidden="true" />
      <span className="event-art-category">{event.category}</span>
    </div>
  )
}
