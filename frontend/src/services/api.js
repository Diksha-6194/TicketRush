import axios from 'axios'

export const TOKEN_STORAGE_KEY = 'ticketrush.accessToken'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000',
  timeout: 12000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const status = error?.response?.status
  const serverMessage = error?.response?.data?.message

  if (status === 400) return serverMessage || 'Please check the information you entered.'
  if (status === 401) return serverMessage || 'Your email or password is incorrect.'
  if (status === 409) return serverMessage || 'An account with this email already exists.'
  if (status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (status === 500) return 'The server had a problem. Please try again shortly.'
  if (status === 503) return 'TicketRush is temporarily unavailable. Please try again shortly.'
  if (!error?.response) return 'Unable to reach TicketRush. Check your connection and try again.'
  return serverMessage || fallback
}

export default api
