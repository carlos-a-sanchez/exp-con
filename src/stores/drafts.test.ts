import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDraftsStore, setExpenseDraftService } from './drafts'
import { useAuthStore } from './auth'
import { addItem, setItemAmount } from '@/domain/draft'
import type { DraftItem, ExpenseDraftService } from '@/services/expenseDraftService'

const draft = (id: string, over: Partial<DraftItem> = {}): DraftItem => ({
  id, status: 'DRAFT', source: 'AI', merchant: id, date: '2026-11-30', monthKey: '2026-11', receiptImageUrl: null,
  paymentMethod: null, creditCardId: null, totalAmount: 1999,
  items: [
    { itemId: 'a', description: 'Milk', quantity: 1, unitAmount: 1250, amount: 1250, categoryId: null, aiConfidence: 1 },
    { itemId: 'b', description: 'Bread', quantity: 1, unitAmount: 749, amount: 749, categoryId: null, aiConfidence: 1 },
  ],
  createdAt: { seconds: 1, nanoseconds: 0 }, approvedAt: null, ...over,
})

function fakeService() {
  let onList: (i: DraftItem[]) => void = () => {}
  let onOne: (i: DraftItem | null) => void = () => {}
  let onErr: (e: unknown) => void = () => {}
  const unsubList = vi.fn()
  const unsubOne = vi.fn()
  const svc = {
    subscribeDrafts: vi.fn((_u: string, d: typeof onList, e: typeof onErr) => { onList = d; onErr = e; return unsubList }),
    subscribeDraft: vi.fn((_u: string, _i: string, d: typeof onOne, e: typeof onErr) => { onOne = d; onErr = e; return unsubOne }),
    save: vi.fn(async () => {}),
    getImageUrl: vi.fn(async (p: string) => `https://x/${p}`),
  } satisfies ExpenseDraftService
  return { svc, unsubList, unsubOne, list: (i: DraftItem[]) => onList(i), one: (i: DraftItem | null) => onOne(i), fail: (e: unknown) => onErr(e) }
}

describe('drafts store', () => {
  let f: ReturnType<typeof fakeService>
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    f = fakeService()
    setExpenseDraftService(f.svc)
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })
  afterEach(() => vi.useRealTimers())

  it('lists only DRAFTs, newest first', () => {
    const s = useDraftsStore()
    s.start()
    f.list([
      draft('old', { createdAt: { seconds: 1, nanoseconds: 0 } }),
      draft('done', { status: 'APPROVED' }),
      draft('new', { createdAt: { seconds: 9, nanoseconds: 0 } }),
    ])
    expect(s.items.map((d) => d.id)).toEqual(['new', 'old'])
    expect(s.loading).toBe(false)
  })

  it('exposes empty state and load errors', () => {
    const s = useDraftsStore()
    s.start()
    f.list([])
    expect(s.items).toEqual([])
    f.fail(new Error('x'))
    expect(s.error).toMatch(/could not load/i)
  })

  it('open exposes a working copy', () => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    expect(s.draft?.merchant).toBe('d1')
    expect(s.notFound).toBe(false)
  })

  it.each([[null], [draft('d1', { status: 'APPROVED' })]])('missing or approved draft is notFound', (doc) => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(doc)
    expect(s.notFound).toBe(true)
    expect(s.draft).toBeNull()
    expect(s.edit((d) => d)).toBe(false)
  })

  it('edit updates the total immediately and saves a recomputed patch, keeping status DRAFT', async () => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    expect(s.edit((d) => setItemAmount(d, 'a', '10.10'))).toBe(true)
    expect(s.draft?.totalAmount).toBe(1759)
    expect(f.svc.save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(500)
    expect(f.svc.save).toHaveBeenCalledTimes(1)
    const [uid, id, patch] = f.svc.save.mock.calls[0] as unknown as [string, string, Record<string, unknown>]
    expect([uid, id]).toEqual(['u1', 'd1'])
    expect(patch.totalAmount).toBe(1759)
    expect(patch).not.toHaveProperty('status')
    expect(s.draft?.status).toBe('DRAFT')
  })

  it('debounces rapid edits into one save', async () => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    s.edit((d) => setItemAmount(d, 'a', '1'))
    s.edit((d) => setItemAmount(d, 'a', '2'))
    s.edit((d) => addItem(d))
    await vi.advanceTimersByTimeAsync(500)
    expect(f.svc.save).toHaveBeenCalledTimes(1)
  })

  it('invalid edit (null) is rejected and does not save', async () => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    expect(s.edit((d) => setItemAmount(d, 'a', 'abc'))).toBe(false)
    await vi.advanceTimersByTimeAsync(500)
    expect(f.svc.save).not.toHaveBeenCalled()
  })

  it('ignores snapshots while a save is pending', () => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    s.edit((d) => setItemAmount(d, 'a', '10.10'))
    f.one(draft('d1'))
    expect(s.draft?.totalAmount).toBe(1759)
  })

  it('close flushes pending edits and unsubscribes', async () => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    s.edit((d) => setItemAmount(d, 'a', '3'))
    await s.close()
    expect(f.svc.save).toHaveBeenCalledTimes(1)
    expect(f.unsubOne).toHaveBeenCalled()
    expect(s.draft).toBeNull()
  })

  it('save failure sets an error', async () => {
    f.svc.save.mockRejectedValueOnce(new Error('x'))
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    s.edit((d) => setItemAmount(d, 'a', '3'))
    await vi.advanceTimersByTimeAsync(500)
    expect(s.error).toMatch(/could not save/i)
  })
})
