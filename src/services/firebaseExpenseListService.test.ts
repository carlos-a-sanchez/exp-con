import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, p: string) => ({ col: p })),
  onSnapshot: vi.fn((_q: unknown, _ok: (s: unknown) => void, _err: unknown) => () => {}),
}))
vi.mock('firebase/firestore', () => ({ collection: m.collection, onSnapshot: m.onSnapshot }))

import { createFirebaseExpenseListService } from './firebaseExpenseListService'

describe('firebaseExpenseListService', () => {
  beforeEach(() => vi.clearAllMocks())

  it('listens to the whole expenses collection of the user (no status filter)', () => {
    createFirebaseExpenseListService({} as never).subscribe('u1', () => {}, () => {})
    expect(m.collection).toHaveBeenCalledWith({}, 'users/u1/expenses')
    expect(m.onSnapshot.mock.calls[0][0]).toEqual({ col: 'users/u1/expenses' })
  })

  it('maps documents to items with their id', () => {
    const onData = vi.fn()
    createFirebaseExpenseListService({} as never).subscribe('u1', onData, () => {})
    m.onSnapshot.mock.calls[0][1]({ docs: [{ id: 'x', data: () => ({ merchant: 'M' }) }] })
    expect(onData).toHaveBeenCalledWith([{ id: 'x', merchant: 'M' }])
  })
})
