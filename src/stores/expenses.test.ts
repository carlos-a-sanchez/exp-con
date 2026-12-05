import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useExpensesStore, setExpenseListService } from './expenses'
import { useAuthStore } from './auth'
import type { ExpenseListItem, ExpenseListService } from '@/services/expenseListService'

const exp = (id: string, over: Partial<ExpenseListItem> = {}): ExpenseListItem => ({
  id, status: 'APPROVED', source: 'AI', merchant: id, date: '2026-12-01', monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CASH', creditCardId: null, totalAmount: 1000, items: [], createdAt: { seconds: 1, nanoseconds: 0 }, approvedAt: null, ...over,
})

function fake() {
  let onData: (i: ExpenseListItem[]) => void = () => {}
  let onErr: (e: unknown) => void = () => {}
  const unsub = vi.fn()
  const svc = { subscribe: vi.fn((_u: string, d: typeof onData, e: typeof onErr) => { onData = d; onErr = e; return unsub }) } satisfies ExpenseListService
  return { svc, unsub, push: (i: ExpenseListItem[]) => onData(i), fail: (e: unknown) => onErr(e) }
}

describe('expenses store', () => {
  let f: ReturnType<typeof fake>
  beforeEach(() => {
    setActivePinia(createPinia())
    f = fake()
    setExpenseListService(f.svc)
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })

  it('subscribes once per uid and exposes sorted, filtered items with total', () => {
    const s = useExpensesStore()
    s.start(); s.start()
    expect(f.svc.subscribe).toHaveBeenCalledTimes(1)
    f.push([exp('a', { date: '2026-12-01', totalAmount: 1010 }), exp('b', { date: '2026-12-02', totalAmount: 2020 }), exp('d', { status: 'DRAFT' })])
    expect(s.loading).toBe(false)
    expect(s.filtered.map((x) => x.id)).toEqual(['b', 'a'])
    expect(s.total).toBe(3030)
    s.filters.status = 'ALL'
    expect(s.filtered).toHaveLength(3)
  })

  it('offers month options and get() by id', () => {
    const s = useExpensesStore()
    s.start()
    f.push([exp('a', { monthKey: '2026-11' }), exp('b')])
    expect(s.months).toEqual(['2026-12', '2026-11'])
    expect(s.get('a')?.id).toBe('a')
    expect(s.get('zz')).toBeUndefined()
  })

  it('resubscribes on uid change and clears on sign-out', async () => {
    const s = useExpensesStore()
    s.init()
    await nextTick()
    f.push([exp('a')])
    const auth = useAuthStore()
    auth.user = { uid: 'u2', email: null, displayName: null }
    await nextTick()
    expect(f.unsub).toHaveBeenCalledTimes(1)
    expect(f.svc.subscribe).toHaveBeenCalledTimes(2)
    auth.user = null
    await nextTick()
    expect(s.items).toEqual([])
  })

  it('sets an error on listener failure', () => {
    const s = useExpensesStore()
    s.start()
    f.fail(new Error('x'))
    expect(s.error).toMatch(/could not load/i)
    expect(s.loading).toBe(false)
  })

  it('moves an expense between status filters when its snapshot changes, without resubscribing', () => {
    const s = useExpensesStore()
    s.start()
    f.push([exp('a', { status: 'DRAFT' })])
    s.filters.status = 'DRAFT'
    expect(s.filtered.map((x) => x.id)).toEqual(['a'])
    f.push([exp('a', { status: 'APPROVED' })])
    expect(s.filtered).toEqual([])
    s.filters.status = 'APPROVED'
    expect(s.filtered.map((x) => x.id)).toEqual(['a'])
    expect(f.svc.subscribe).toHaveBeenCalledTimes(1)
  })

  it('only ever reads: the service exposes no write method and filtering never touches it', () => {
    const s = useExpensesStore()
    s.start()
    f.push([exp('a')])
    s.filters.month = '2026-12'
    s.get('a')
    expect(Object.keys(f.svc)).toEqual(['subscribe'])
    expect(f.svc.subscribe).toHaveBeenCalledTimes(1)
  })
})
