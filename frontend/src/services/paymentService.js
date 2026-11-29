import api from './api'

export async function simulatePayment(payload, idempotencyKey) {
  const { data } = await api.post('/api/payments', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return data
}

export async function listMyPayments() {
  const { data } = await api.get('/api/payments/my')
  return data.payments
}

export async function getPaymentForBooking(bookingId) {
  const { data } = await api.get(`/api/payments/${encodeURIComponent(bookingId)}`)
  return data
}
