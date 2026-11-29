import api from './api'

export async function signup(payload) {
  const { data } = await api.post('/api/auth/signup', payload)
  return data
}

export async function login(payload) {
  const { data } = await api.post('/api/auth/login', payload)
  return data
}

export async function getCurrentUser(token) {
  const { data } = await api.get('/api/auth/me', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  return data
}
