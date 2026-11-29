import api from './api'

export function listEvents(params = {}) {
  return api.get('/api/events', { params })
}

export function getEvent(eventId) {
  return api.get(`/api/events/${encodeURIComponent(eventId)}`)
}
