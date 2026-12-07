import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDraftsStore, setExpenseDraftService, setExpenseApprovalService } from './drafts'
import { useAuthStore } from './auth'
import { addItem, emptyManualDraft, setItemAmount } from '@/domain/draft'
import type { DraftItem, ExpenseDraftService } from '@/services/expenseDraftService'
import { ApprovalError, type ExpenseApprovalService } from '@/services/expenseApprovalService'
import { useCategoriesStore } from './categories'
import { useReceiptsStore } from './receipts'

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
    createManual: vi.fn(async (_u: string, _d: ReturnType<typeof emptyManualDraft>) => 'new1'),
    delete: vi.fn(async (_u: string, _i: string) => {}),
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

describe('drafts store approve', () => {
  let f: ReturnType<typeof fakeService>
  let approve: ReturnType<typeof vi.fn<ExpenseApprovalService['approve']>>
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    f = fakeService()
    approve = vi.fn(async () => {})
    setExpenseDraftService(f.svc)
    setExpenseApprovalService({ approve })
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })
  afterEach(() => vi.useRealTimers())

  const opened = () => {
    const s = useDraftsStore()
    s.open('d1')
    f.one(draft('d1'))
    return s
  }

  it('flushes pending edits before approving, then clears the working copy', async () => {
    const s = opened()
    s.edit((d) => ({ ...d, merchant: 'New' }))
    const order: string[] = []
    f.svc.save.mockImplementation(async () => { order.push('save') })
    approve.mockImplementation(async () => { order.push('approve') })
    expect(await s.approve()).toBe(true)
    expect(order).toEqual(['save', 'approve'])
    expect(approve).toHaveBeenCalledWith('u1', 'd1')
    expect(s.draft).toBeNull()
    expect(s.notFound).toBe(false)
    expect(s.approving).toBe(false)
  })

  it('clears the Scan Ticket success card for the approved draft', async () => {
    const s = opened()
    const r = useReceiptsStore()
    r.status = 'success'
    r.result = { expenseId: 'd1', merchant: 'M', totalAmount: 1 } as never
    await s.approve()
    expect(r.status).toBe('idle')
    expect(r.result).toBeNull()
  })

  it('keeps the draft and exposes the message on ApprovalError', async () => {
    const s = opened()
    approve.mockRejectedValue(new ApprovalError('BUDGET_MISSING', 'No budget exists for 2026-11; create it first.'))
    expect(await s.approve()).toBe(false)
    expect(s.approveError).toBe('No budget exists for 2026-11; create it first.')
    expect(s.draft?.id).toBe('d1')
    expect(s.approving).toBe(false)
  })

  it('names the missing category', async () => {
    const s = opened()
    useCategoriesStore().items = [{ id: 'c1', name: 'Groceries', icon: 'i', color: '#000', active: true, createdAt: null }]
    approve.mockRejectedValue(new ApprovalError('CATEGORY_MISSING', 'x', 'c1'))
    await s.approve()
    expect(s.approveError).toContain('Groceries')
  })

  it('uses a generic message for unexpected errors', async () => {
    const s = opened()
    approve.mockRejectedValue(new Error('boom'))
    await s.approve()
    expect(s.approveError).toBe('Could not approve the expense. Please try again.')
  })

  it('ignores a second call while approving', async () => {
    const s = opened()
    let release = () => {}
    approve.mockImplementation(() => new Promise<void>((r) => { release = r }))
    const first = s.approve()
    await vi.advanceTimersByTimeAsync(0)
    expect(await s.approve()).toBe(false)
    release()
    await first
    expect(approve).toHaveBeenCalledTimes(1)
  })
})

describe('drafts store createManual', () => {
  let f: ReturnType<typeof fakeService>
  beforeEach(() => {
    setActivePinia(createPinia())
    f = fakeService()
    setExpenseDraftService(f.svc)
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })

  it('creates an empty manual draft for today and returns its id', async () => {
    const s = useDraftsStore()
    expect(await s.createManual()).toBe('new1')
    expect(f.svc.createManual).toHaveBeenCalledTimes(1)
    const [uid, d] = f.svc.createManual.mock.calls[0]
    expect(uid).toBe('u1')
    expect(d).toMatchObject({ status: 'DRAFT', source: 'MANUAL', receiptImageUrl: null, items: [], totalAmount: 0 })
    expect(d.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(d.monthKey).toBe(d.date.slice(0, 7))
  })

  it('sets an error and returns null on failure', async () => {
    f.svc.createManual.mockRejectedValueOnce(new Error('x'))
    const s = useDraftsStore()
    expect(await s.createManual()).toBeNull()
    expect(s.createError).toMatch(/could not create/i)
  })

  it('ignores a second call while in flight', async () => {
    let release = (_id: string) => {}
    f.svc.createManual.mockImplementationOnce(() => new Promise<string>((r) => { release = r }))
    const s = useDraftsStore()
    const first = s.createManual()
    expect(await s.createManual()).toBeNull()
    release('n2')
    expect(await first).toBe('n2')
    expect(f.svc.createManual).toHaveBeenCalledTimes(1)
  })

  it('never touches budgets or statements (service has no such methods)', async () => {
    await useDraftsStore().createManual()
    expect(Object.keys(f.svc).sort()).toEqual(['createManual', 'delete', 'getImageUrl', 'save', 'subscribeDraft', 'subscribeDrafts'])
  })

  describe('delete', () => {
    beforeEach(() => { vi.useFakeTimers() })
    afterEach(() => { vi.useRealTimers() })
    const emptyDraft = (id: string) => draft(id, { items: [], merchant: '', totalAmount: 0 })

    it('removes a draft through the service', async () => {
      const s = useDraftsStore()
      expect(await s.remove('d1')).toBe(true)
      expect(f.svc.delete).toHaveBeenCalledWith('u1', 'd1')
    })

    it('discards pending edits of the open draft without saving or flagging not found', async () => {
      const s = useDraftsStore()
      s.open('d1')
      f.one(draft('d1'))
      s.edit((d) => ({ ...d, merchant: 'Changed' }))
      expect(await s.remove('d1')).toBe(true)
      await vi.advanceTimersByTimeAsync(1000)
      await s.close()
      expect(f.svc.save).not.toHaveBeenCalled()
      expect(f.unsubOne).toHaveBeenCalled()
      expect(s.draft).toBeNull()
      expect(s.notFound).toBe(false)
    })

    it('reports a failure, keeps listed drafts and reopens the open draft', async () => {
      f.svc.delete.mockRejectedValueOnce(new Error('denied'))
      const s = useDraftsStore()
      s.start()
      f.list([draft('d1')])
      s.open('d1')
      f.one(draft('d1'))
      expect(await s.remove('d1')).toBe(false)
      expect(s.deleteError).toMatch(/could not delete/i)
      expect(s.items.map((i) => i.id)).toEqual(['d1'])
      expect(f.svc.subscribeDraft).toHaveBeenCalledTimes(2)
    })

    it('clears the scan card only when it points at the deleted draft', async () => {
      const s = useDraftsStore()
      const r = useReceiptsStore()
      r.result = { expenseId: 'other', merchant: 'x', totalAmount: 1 } as never
      await s.remove('d1')
      expect(r.result).not.toBeNull()
      r.result = { expenseId: 'd1', merchant: 'x', totalAmount: 1 } as never
      await s.remove('d1')
      expect(r.result).toBeNull()
    })

    it('removeEmpty deletes only empty drafts', async () => {
      const s = useDraftsStore()
      s.start()
      f.list([emptyDraft('e1'), emptyDraft('e2'), emptyDraft('e3'), draft('full')])
      expect(await s.removeEmpty()).toBe(true)
      expect(f.svc.delete.mock.calls.map((c) => c[1]).sort()).toEqual(['e1', 'e2', 'e3'])
    })

    it('removeEmpty reports a partial failure', async () => {
      f.svc.delete.mockRejectedValueOnce(new Error('x'))
      const s = useDraftsStore()
      s.start()
      f.list([emptyDraft('e1'), emptyDraft('e2')])
      expect(await s.removeEmpty()).toBe(false)
      expect(f.svc.delete).toHaveBeenCalledTimes(2)
      expect(s.deleteError).toMatch(/could not delete/i)
    })
  })
})
