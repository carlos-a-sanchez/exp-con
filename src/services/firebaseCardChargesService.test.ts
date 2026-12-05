import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, p: string) => ({ col: p })),
  where: vi.fn((...a: unknown[]) => ({ where: a })),
  query: vi.fn((...a: unknown[]) => ({ query: a })),
  onSnapshot: vi.fn(() => () => {}),
}))
vi.mock('firebase/firestore', () => m)

import { createFirebaseCardChargesService } from './firebaseCardChargesService'

describe('firebaseCardChargesService', () => {
  beforeEach(() => vi.clearAllMocks())

  it('queries only APPROVED expenses of the card and month (equality filters, no index)', () => {
    createFirebaseCardChargesService({} as never).subscribe('u1', 'k1', '2026-12', () => {}, () => {})
    expect(m.collection).toHaveBeenCalledWith({}, 'users/u1/expenses')
    expect(m.where).toHaveBeenCalledWith('status', '==', 'APPROVED')
    expect(m.where).toHaveBeenCalledWith('creditCardId', '==', 'k1')
    expect(m.where).toHaveBeenCalledWith('monthKey', '==', '2026-12')
  })

  it('maps snapshot docs with ids', () => {
    const onData = vi.fn()
    createFirebaseCardChargesService({} as never).subscribe('u1', 'k1', '2026-12', onData, () => {})
    const cb = (m.onSnapshot.mock.calls[0] as unknown as [unknown, (s: unknown) => void])[1]
    cb({ docs: [{ id: 'e1', data: () => ({ merchant: 'A' }) }] })
    expect(onData).toHaveBeenCalledWith([{ id: 'e1', merchant: 'A' }])
  })
})
