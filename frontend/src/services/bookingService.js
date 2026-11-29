import api from './api'

export async function createBooking(payload, idempotencyKey) {
  const { data } = await api.post('/api/bookings', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return data
}

export async function listMyBookings() {
  const { data } = await api.get('/api/bookings/my')
  return data.bookings
}

export async function getBooking(bookingId) {
  const { data } = await api.get(`/api/bookings/${encodeURIComponent(bookingId)}`)
  return data.booking
}

export async function cancelBooking(bookingId) {
  const { data } = await api.post(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`)
  return data.booking
}
