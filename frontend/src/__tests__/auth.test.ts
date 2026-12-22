import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import axios, { AxiosError } from 'axios'
import { setActivePinia, createPinia } from 'pinia'
import { http } from '@/api/http'
import { useAuthStore } from '@/stores/auth'

// Mock the API module
vi.mock('@/api/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
  getProfile: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
  verifyEmail: vi.fn(),
  getGithubLoginUrl: vi.fn(() => '/api/v1/auth/github'),
}))

import { login as apiLogin, getProfile } from '@/api/auth'

describe('Auth Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    sessionStorage.clear()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts with no user', () => {
    const store = useAuthStore()
    expect(store.isLoggedIn).toBe(false)
    expect(store.user).toBeNull()
  })

  it('login stores only the access token in sessionStorage and fetches the profile', async () => {
    const mockLogin = vi.mocked(apiLogin)
    const mockProfile = vi.mocked(getProfile)

    mockLogin.mockResolvedValue({
      access_token: 'test-token',
      refresh_token: 'test-refresh',
      token_type: 'bearer',
    })
    mockProfile.mockResolvedValue({
      id: 1,
      username: 'testuser',
      role: 'user',
      bio: null,
      avatar: null,
      email_verified: false,
      created_at: '2024-01-01T00:00:00Z',
    })

    const store = useAuthStore()
    await store.login('testuser', 'password')

    expect(store.isLoggedIn).toBe(true)
    expect(store.token).toBe('test-token')
    expect(mockProfile).toHaveBeenCalledOnce()
    expect(store.username).toBe('testuser')
    expect(sessionStorage.getItem('token')).toBe('test-token')
    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('refresh_token')).toBeNull()
    expect(sessionStorage.getItem('refresh_token')).toBeNull()
  })

  it('refreshes with cookies after a 401 and retries with the new access token', async () => {
    sessionStorage.setItem('token', 'expired')
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { access_token: 'renewed', refresh_token: 'unused' },
    })
    const headers: unknown[] = []
    await http.get('/protected', {
      adapter: async (config) => {
        headers.push(config.headers.Authorization)
        const response = { config, headers: {}, data: {}, status: 200, statusText: 'OK' }
        if (headers.length === 1) {
          throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
            ...response, status: 401, statusText: 'Unauthorized',
          })
        }
        return response
      },
    })

    expect(refresh).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/\/auth\/refresh$/), {}, { withCredentials: true })
    expect(headers).toEqual(['Bearer expired', 'Bearer renewed'])
    expect(sessionStorage.getItem('token')).toBe('renewed')
    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('refresh_token')).toBeNull()
    expect(sessionStorage.getItem('refresh_token')).toBeNull()
  })

  it.each(['succeeds', 'fails'])('logout clears state and storage when the request %s', async (result) => {
    const logout = vi.spyOn(http, 'post')
    if (result === 'fails') logout.mockRejectedValue(new Error('offline'))
    else logout.mockResolvedValue({})
    const mockLogin = vi.mocked(apiLogin)
    const mockProfile = vi.mocked(getProfile)

    mockLogin.mockResolvedValue({
      access_token: 'token',
      refresh_token: 'refresh',
      token_type: 'bearer',
    })
    mockProfile.mockResolvedValue({
      id: 1,
      username: 'test',
      role: 'user',
      bio: null,
      avatar: null,
      email_verified: false,
      created_at: '2024-01-01T00:00:00Z',
    })

    const store = useAuthStore()
    await store.login('test', 'pass')
    localStorage.setItem('user', 'test')
    expect(store.username).toBe('test')
    expect(sessionStorage.getItem('token')).toBe('token')

    await store.logout()

    expect(logout).toHaveBeenCalledExactlyOnceWith('/auth/logout', {}, { withCredentials: true })
    expect(store.isLoggedIn).toBe(false)
    expect(store.token).toBeNull()
    expect(store.user).toBeNull()
    expect(sessionStorage.getItem('token')).toBeNull()
    expect(sessionStorage.getItem('refresh_token')).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('refresh_token')).toBeNull()
  })

  it('isAdmin checks role', async () => {
    const mockLogin = vi.mocked(apiLogin)
    const mockProfile = vi.mocked(getProfile)

    mockLogin.mockResolvedValue({
      access_token: 'admin-token',
      refresh_token: 'admin-refresh',
      token_type: 'bearer',
    })
    mockProfile.mockResolvedValue({
      id: 1,
      username: 'admin',
      role: 'super_admin',
      bio: null,
      avatar: null,
      email_verified: true,
      created_at: '2024-01-01T00:00:00Z',
    })

    const store = useAuthStore()
    await store.login('admin', 'pass')
    expect(store.isAdmin).toBe(true)
  })
})
