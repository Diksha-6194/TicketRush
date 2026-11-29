import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { TOKEN_STORAGE_KEY } from '../services/api'
import { getCurrentUser, login as loginRequest } from '../services/authService'

const AuthContext = createContext(null)

function clearStoredSession() {
  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [status, setStatus] = useState('checking')
  const [sessionError, setSessionError] = useState('')

  const restoreSession = useCallback(async (storedToken) => {
    setStatus('checking')
    setSessionError('')
    try {
      const result = await getCurrentUser(storedToken)
      setToken(storedToken)
      setUser(result.user)
      setStatus('authenticated')
    } catch (error) {
      if (error?.response?.status === 401) {
        clearStoredSession()
        setToken(null)
        setUser(null)
        setStatus('unauthenticated')
        return
      }

      setToken(storedToken)
      setUser(null)
      setSessionError('We could not verify your session. Check your connection and try again.')
      setStatus('unavailable')
    }
  }, [])

  useEffect(() => {
    let active = true
    const storedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY)
    if (!storedToken) {
      setStatus('unauthenticated')
      return () => { active = false }
    }

    const checkSession = async () => {
      try {
        const result = await getCurrentUser(storedToken)
        if (!active) return
        setToken(storedToken)
        setUser(result.user)
        setStatus('authenticated')
      } catch (error) {
        if (!active) return
        if (error?.response?.status === 401) {
          clearStoredSession()
          setToken(null)
          setUser(null)
          setStatus('unauthenticated')
          return
        }
        setToken(storedToken)
        setSessionError('We could not verify your session. Check your connection and try again.')
        setStatus('unavailable')
      }
    }

    checkSession()
    return () => { active = false }
  }, [])

  const signIn = useCallback(async (credentials) => {
    const result = await loginRequest(credentials)
    if (typeof result.token !== 'string' || !result.token) {
      throw new Error('The server did not return an authentication token.')
    }

    window.localStorage.setItem(TOKEN_STORAGE_KEY, result.token)
    setToken(result.token)
    setStatus('checking')
    setSessionError('')

    try {
      const profile = await getCurrentUser(result.token)
      setUser(profile.user)
      setStatus('authenticated')
      return profile.user
    } catch (error) {
      if (error?.response?.status === 401) {
        clearStoredSession()
        setToken(null)
        setUser(null)
        setStatus('unauthenticated')
      } else {
        setSessionError('Your login succeeded, but we could not load your profile. Please retry.')
        setStatus('unavailable')
      }
      throw error
    }
  }, [])

  const signOut = useCallback(() => {
    clearStoredSession()
    setToken(null)
    setUser(null)
    setSessionError('')
    setStatus('unauthenticated')
  }, [])

  const retrySession = useCallback(async () => {
    const storedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY)
    if (!storedToken) {
      setToken(null)
      setUser(null)
      setStatus('unauthenticated')
      return
    }
    await restoreSession(storedToken)
  }, [restoreSession])

  const value = useMemo(() => ({
    user,
    token,
    status,
    sessionError,
    isAuthenticated: status === 'authenticated' && Boolean(user),
    signIn,
    signOut,
    retrySession,
  }), [user, token, status, sessionError, signIn, signOut, retrySession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
