import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore, setAuthService } from './auth'
import { AuthError, type AuthService, type AuthUser } from '@/services/authService'
import { useUserPaths } from '@/services/paths'

function fakeService() {
  let cb: (u: AuthUser | null) => void = () => {}
  const svc = {
    onAuthStateChanged: vi.fn((fn: (u: AuthUser | null) => void) => { cb = fn; return () => {} }),
    signInWithEmail: vi.fn(async () => {}),
    register: vi.fn(async () => {}),
    signInWithGoogle: vi.fn(async () => {}),
    signOut: vi.fn(async () => { cb(null) }),
  } satisfies AuthService
  return { svc, emit: (u: AuthUser | null) => cb(u) }
}

describe('auth store', () => {
  let f: ReturnType<typeof fakeService>
  beforeEach(() => {
    setActivePinia(createPinia())
    f = fakeService()
    setAuthService(f.svc)
  })

  it('is not ready until the first auth callback, then resolves', async () => {
    const s = useAuthStore()
    s.init()
    expect(s.ready).toBe(false)
    f.emit(null)
    await s.whenReady
    expect(s.ready).toBe(true)
    expect(s.user).toBeNull()
    expect(s.isAuthenticated).toBe(false)
  })

  it('exposes uid when signed in and clears on sign-out', async () => {
    const s = useAuthStore()
    s.init()
    f.emit({ uid: 'abc123', email: 'a@b.com', displayName: null })
    await s.whenReady
    expect(s.uid).toBe('abc123')
    expect(useUserPaths().path('categories')).toBe('users/abc123/categories')
    await s.signOut()
    expect(s.user).toBeNull()
    expect(s.uid).toBeNull()
  })

  it('useUserPaths throws when signed out', () => {
    const s = useAuthStore()
    s.init()
    f.emit(null)
    expect(() => useUserPaths().path('x')).toThrow(/uid/i)
  })

  it('signs in with email', async () => {
    const s = useAuthStore()
    await s.signInWithEmail('a@b.com', 'secret1')
    expect(f.svc.signInWithEmail).toHaveBeenCalledWith('a@b.com', 'secret1')
    expect(s.error).toBeNull()
  })

  it('maps invalid credentials to a clear error', async () => {
    f.svc.signInWithEmail.mockRejectedValueOnce(new AuthError('auth/invalid-credential'))
    const s = useAuthStore()
    await expect(s.signInWithEmail('a@b.com', 'bad')).resolves.toBe(false)
    expect(s.error).toMatch(/invalid email or password/i)
  })

  it('registers a new account', async () => {
    const s = useAuthStore()
    await s.register('new@b.com', 'secret1')
    expect(f.svc.register).toHaveBeenCalledWith('new@b.com', 'secret1')
  })

  it('maps email-already-in-use on register', async () => {
    f.svc.register.mockRejectedValueOnce(new AuthError('auth/email-already-in-use'))
    const s = useAuthStore()
    await s.register('a@b.com', 'secret1')
    expect(s.error).toMatch(/already/i)
  })

  it('signs in with Google', async () => {
    const s = useAuthStore()
    await expect(s.signInWithGoogle()).resolves.toBe(true)
    expect(f.svc.signInWithGoogle).toHaveBeenCalled()
  })

  it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])(
    'treats %s as a non-error',
    async (code) => {
      f.svc.signInWithGoogle.mockRejectedValueOnce(new AuthError(code))
      const s = useAuthStore()
      await expect(s.signInWithGoogle()).resolves.toBe(false)
      expect(s.error).toBeNull()
    },
  )
})
