import { describe, expect, it, vi } from 'vitest'
import { shouldUseEmulators, connectEmulators, readFirebaseConfig } from './env'

describe('shouldUseEmulators', () => {
  it('is false in production without flag', () => {
    expect(shouldUseEmulators({ DEV: false })).toBe(false)
  })
  it('is true in dev', () => {
    expect(shouldUseEmulators({ DEV: true })).toBe(true)
  })
  it('is true when VITE_USE_EMULATORS is "true"', () => {
    expect(shouldUseEmulators({ DEV: false, VITE_USE_EMULATORS: 'true' })).toBe(true)
  })
  it('is false when VITE_USE_EMULATORS is "false" even in dev', () => {
    expect(shouldUseEmulators({ DEV: true, VITE_USE_EMULATORS: 'false' })).toBe(false)
  })
})

describe('connectEmulators', () => {
  const mk = () => ({ auth: vi.fn(), firestore: vi.fn(), storage: vi.fn(), functions: vi.fn() })

  it('does not connect when disabled', () => {
    const c = mk()
    connectEmulators({ DEV: false }, c)
    expect(c.auth).not.toHaveBeenCalled()
    expect(c.firestore).not.toHaveBeenCalled()
    expect(c.storage).not.toHaveBeenCalled()
    expect(c.functions).not.toHaveBeenCalled()
  })

  it('connects all four services when enabled', () => {
    const c = mk()
    connectEmulators({ DEV: true }, c)
    expect(c.auth).toHaveBeenCalledOnce()
    expect(c.firestore).toHaveBeenCalledOnce()
    expect(c.storage).toHaveBeenCalledOnce()
    expect(c.functions).toHaveBeenCalledOnce()
  })
})

describe('readFirebaseConfig', () => {
  it('reads values from env', () => {
    const cfg = readFirebaseConfig({ VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_PROJECT_ID: 'p' })
    expect(cfg.apiKey).toBe('k')
    expect(cfg.projectId).toBe('p')
  })
  it('falls back to demo values when emulators are on and env is empty', () => {
    const cfg = readFirebaseConfig({ DEV: true })
    expect(cfg.apiKey).toBeTruthy()
    expect(cfg.projectId).toMatch(/^demo-/)
  })
  it('provides an authDomain for emulator popups when env is empty', () => {
    expect(readFirebaseConfig({ DEV: true }).authDomain).toBe('localhost')
  })
  it('provides a default storage bucket for emulators when env is empty', () => {
    expect(readFirebaseConfig({ DEV: true }).storageBucket).toBe('demo-exp-con.appspot.com')
    expect(readFirebaseConfig({ DEV: true, VITE_FIREBASE_STORAGE_BUCKET: 'b' }).storageBucket).toBe('b')
    expect(readFirebaseConfig({ DEV: false }).storageBucket).toBeUndefined()
  })
  it('does not invent values in production', () => {
    expect(readFirebaseConfig({ DEV: false }).apiKey).toBeUndefined()
  })
})
