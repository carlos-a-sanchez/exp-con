import { describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setCardStatementsService, useCardStatementsStore } from './cardStatements'
import { useAuthStore } from '@/stores/auth'
import type { CardStatements, CardStatementsService } from '@/services/cardStatementsService'

let emit: (s: CardStatements) => void
let fail: (e: unknown) => void
const unsub = vi.fn()
const svc = { subscribe: vi.fn((_u, _c, _m, onData, onError) => { emit = onData; fail = onError; return unsub }) } satisfies CardStatementsService
const stmt = (b: number, i = 0) => ({ previousRevolvingBalance: 0, currentRevolvingCharges: 0, totalInstallmentsDue: i, totalStatementBalance: b })

function setup() {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  setCardStatementsService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  return useCardStatementsStore()
}

describe('cardStatements store', () => {
  it('exposes the statement balance per card, 0 when there is no statement', () => {
    const s = setup()
    s.load(['a', 'b'], '2026-12')
    emit({ a: stmt(60000, 50000), b: null })
    expect(svc.subscribe).toHaveBeenCalledWith('u1', ['a', 'b'], '2026-12', expect.any(Function), expect.any(Function))
    expect(s.balanceOf('a')).toBe(60000)
    expect(s.balanceOf('b')).toBe(0)
    expect(s.installmentsOf('a')).toBe(50000)
    expect(s.installmentsOf('b')).toBe(0)
  })

  it('re-subscribes when reloaded and closes the previous listener', () => {
    const s = setup()
    s.load(['a'], '2026-12'); s.load(['a'], '2026-11')
    expect(unsub).toHaveBeenCalledTimes(1)
    expect(svc.subscribe).toHaveBeenCalledTimes(2)
  })

  it('does not subscribe without cards', () => {
    const s = setup()
    s.load([], '2026-12')
    expect(svc.subscribe).not.toHaveBeenCalled()
  })

  it('clears data and reports on error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const s = setup()
    s.load(['a'], '2026-12'); emit({ a: stmt(1) }); fail(new Error('x'))
    expect(s.balanceOf('a')).toBe(0)
    expect(s.error).toBeTruthy()
  })
})
