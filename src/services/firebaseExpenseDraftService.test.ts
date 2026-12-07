import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, p: string) => ({ col: p })),
  doc: vi.fn((_db: unknown, p: string) => ({ doc: p })),
  where: vi.fn((...a: unknown[]) => ({ where: a })),
  query: vi.fn((...a: unknown[]) => ({ query: a })),
  onSnapshot: vi.fn(() => () => {}),
  updateDoc: vi.fn(async () => {}),
  deleteDoc: vi.fn(async () => {}),
  addDoc: vi.fn(async () => ({ id: 'new1' })),
  serverTimestamp: vi.fn(() => 'TS'),
  getDownloadURL: vi.fn(async () => 'https://img'),
  ref: vi.fn((_s: unknown, p: string) => ({ path: p })),
}))
vi.mock('firebase/firestore', () => ({
  collection: m.collection, doc: m.doc, where: m.where, query: m.query, onSnapshot: m.onSnapshot,
  updateDoc: m.updateDoc, deleteDoc: m.deleteDoc, addDoc: m.addDoc, serverTimestamp: m.serverTimestamp,
}))
vi.mock('firebase/storage', () => ({ getDownloadURL: m.getDownloadURL, ref: m.ref }))

import { createFirebaseExpenseDraftService } from './firebaseExpenseDraftService'

describe('firebaseExpenseDraftService', () => {
  beforeEach(() => vi.clearAllMocks())
  const svc = () => createFirebaseExpenseDraftService({} as never, {} as never)

  it('queries only DRAFT expenses of the user', () => {
    svc().subscribeDrafts('u1', () => {}, () => {})
    expect(m.collection).toHaveBeenCalledWith({}, 'users/u1/expenses')
    expect(m.where).toHaveBeenCalledWith('status', '==', 'DRAFT')
  })

  it('maps snapshots to items with ids; missing doc gives null', () => {
    const onData = vi.fn()
    svc().subscribeDraft('u1', 'd1', onData, () => {})
    const cb = (m.onSnapshot.mock.calls[0] as unknown as [unknown, (s: unknown) => void])[1]
    cb({ exists: () => true, id: 'd1', data: () => ({ merchant: 'A' }) })
    cb({ exists: () => false })
    expect(onData).toHaveBeenNthCalledWith(1, { id: 'd1', merchant: 'A' })
    expect(onData).toHaveBeenNthCalledWith(2, null)
  })

  it('save writes the patch plus updatedAt and never status', async () => {
    const patch = { merchant: 'A', date: '2026-12-01', monthKey: '2026-12', paymentMethod: null, creditCardId: null, items: [], totalAmount: 0 }
    await svc().save('u1', 'd1', patch)
    expect(m.doc).toHaveBeenCalledWith({}, 'users/u1/expenses/d1')
    expect(m.updateDoc).toHaveBeenCalledWith({ doc: 'users/u1/expenses/d1' }, { ...patch, updatedAt: 'TS' })
  })

  it('createManual adds the draft with server timestamps and returns the id', async () => {
    const d = { status: 'DRAFT', source: 'MANUAL', items: [] } as never
    expect(await svc().createManual('u1', d)).toBe('new1')
    expect(m.collection).toHaveBeenCalledWith({}, 'users/u1/expenses')
    expect(m.addDoc).toHaveBeenCalledWith({ col: 'users/u1/expenses' }, { status: 'DRAFT', source: 'MANUAL', items: [], createdAt: 'TS', updatedAt: 'TS' })
  })

  it('resolves image download URLs from the storage path', async () => {
    expect(await svc().getImageUrl('users/u1/receipts/r1')).toBe('https://img')
    expect(m.ref).toHaveBeenCalledWith({}, 'users/u1/receipts/r1')
  })

  it('deletes only the expense document', async () => {
    await svc().delete('u1', 'd1')
    expect(m.doc).toHaveBeenCalledWith({}, 'users/u1/expenses/d1')
    expect(m.deleteDoc).toHaveBeenCalledTimes(1)
    expect(m.deleteDoc).toHaveBeenCalledWith({ doc: 'users/u1/expenses/d1' })
  })
})
