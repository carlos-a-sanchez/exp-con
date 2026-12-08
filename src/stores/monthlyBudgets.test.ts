import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { setMonthlyBudgetService, useMonthlyBudgetsStore } from './monthlyBudgets'
import { useAuthStore } from './auth'
import {
  CategoryHasSpendingError, MonthExistsError, MonthHasSpendingError, SourceMonthNotFoundError,
  type MonthlyBudgetItem, type MonthlyBudgetService,
} from '@/services/monthlyBudgetService'

const month = (id: string): MonthlyBudgetItem => ({ id, month: id, totalAllocated: 100, totalSpent: 0, statusFlag: 'GREEN' })

function fakeService() {
  let onMonths: (i: MonthlyBudgetItem[]) => void = () => {}
  let onMonthsError: (e: unknown) => void = () => {}
  const unsubMonths = vi.fn()
  const unsubCats = vi.fn()
  const svc = {
    subscribeMonths: vi.fn((_u: string, d: typeof onMonths, e: typeof onMonthsError) => { onMonths = d; onMonthsError = e; return unsubMonths }),
    subscribeCategories: vi.fn(() => unsubCats),
    createMonth: vi.fn(async () => {}),
    setAllocation: vi.fn(async () => {}),
    addCategory: vi.fn(async () => {}),
    removeCategory: vi.fn(async () => {}),
    deleteMonth: vi.fn(async () => {}),
  } satisfies MonthlyBudgetService
  return { svc, unsubMonths, unsubCats, emit: (i: MonthlyBudgetItem[]) => onMonths(i), fail: (e: unknown) => onMonthsError(e) }
}

describe('monthly budgets store', () => {
  let f: ReturnType<typeof fakeService>
  beforeEach(() => {
    setActivePinia(createPinia())
    f = fakeService()
    setMonthlyBudgetService(f.svc)
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })

  it('lists months newest first', () => {
    const s = useMonthlyBudgetsStore()
    s.start()
    f.emit([month('2026-11'), month('2026-12'), month('2026-01')])
    expect(s.sorted.map((m) => m.id)).toEqual(['2026-12', '2026-11', '2026-01'])
    expect(s.loading).toBe(false)
  })

  it('subscribes to categories of the selected month and unsubscribes on change/stop', () => {
    const s = useMonthlyBudgetsStore()
    s.start()
    s.select('2026-11')
    expect(f.svc.subscribeCategories).toHaveBeenCalledWith('u1', '2026-11', expect.any(Function), expect.any(Function))
    s.select('2026-12')
    expect(f.unsubCats).toHaveBeenCalledTimes(1)
    s.stop()
    expect(f.unsubMonths).toHaveBeenCalled()
    expect(f.unsubCats).toHaveBeenCalledTimes(2)
    expect(s.items).toEqual([])
    expect(s.selected).toBeNull()
  })

  it('shows an error and no stale months when the listener fails', () => {
    const s = useMonthlyBudgetsStore()
    s.start()
    f.emit([month('2026-12')])
    f.fail(new Error('x'))
    expect(s.items).toEqual([])
    expect(s.error).toMatch(/could not load/i)
  })

  it('restarts when the user changes', async () => {
    const s = useMonthlyBudgetsStore()
    s.init()
    await nextTick()
    expect(f.svc.subscribeMonths).toHaveBeenCalledTimes(1)
    useAuthStore().user = null
    await nextTick()
    expect(f.unsubMonths).toHaveBeenCalled()
  })

  describe('create', () => {
    it('creates from a template, a clone and blank', async () => {
      const s = useMonthlyBudgetsStore()
      s.start()
      const rows = [{ categoryId: 'c1', defaultAmount: 100 }]
      expect(await s.create('2026-12', { kind: 'template', categories: rows })).toBe(true)
      expect(f.svc.createMonth).toHaveBeenLastCalledWith('u1', '2026-12', { kind: 'template', categories: rows })
      expect(await s.create('2027-01', { kind: 'clone', from: '2026-12' })).toBe(true)
      expect(await s.create('2027-02', { kind: 'blank' })).toBe(true)
      expect(f.svc.createMonth).toHaveBeenCalledTimes(3)
    })

    it('rejects an invalid key before calling the service', async () => {
      const s = useMonthlyBudgetsStore()
      expect(await s.create('2026-13', { kind: 'blank' })).toBe(false)
      expect(s.error).toMatch(/YYYY-MM/)
      expect(f.svc.createMonth).not.toHaveBeenCalled()
    })

    it('rejects a month already in the list without writing', async () => {
      const s = useMonthlyBudgetsStore()
      s.start()
      f.emit([month('2026-12')])
      expect(await s.create('2026-12', { kind: 'blank' })).toBe(false)
      expect(s.error).toMatch(/already exists/i)
      expect(f.svc.createMonth).not.toHaveBeenCalled()
    })

    it('reports a month that already exists in the backend', async () => {
      const s = useMonthlyBudgetsStore()
      f.svc.createMonth.mockRejectedValueOnce(new MonthExistsError())
      expect(await s.create('2026-12', { kind: 'blank' })).toBe(false)
      expect(s.error).toMatch(/already exists/i)
    })

    it('reports a missing clone source', async () => {
      const s = useMonthlyBudgetsStore()
      f.svc.createMonth.mockRejectedValueOnce(new SourceMonthNotFoundError())
      expect(await s.create('2026-12', { kind: 'clone', from: '2026-05' })).toBe(false)
      expect(s.error).toMatch(/source month/i)
    })

    it('rejects an empty template', async () => {
      const s = useMonthlyBudgetsStore()
      expect(await s.create('2026-12', { kind: 'template', categories: [] })).toBe(false)
      expect(f.svc.createMonth).not.toHaveBeenCalled()
    })
  })

  describe('allocations', () => {
    it('sets a valid allocation in cents', async () => {
      const s = useMonthlyBudgetsStore()
      expect(await s.setAllocation('2026-12', 'c1', '5000.00')).toBe(true)
      expect(f.svc.setAllocation).toHaveBeenCalledWith('u1', '2026-12', 'c1', 500000)
    })

    it('rejects invalid allocations without writing', async () => {
      const s = useMonthlyBudgetsStore()
      expect(await s.setAllocation('2026-12', 'c1', '1.234')).toBe(false)
      expect(s.error).toMatch(/valid amount/i)
      expect(f.svc.setAllocation).not.toHaveBeenCalled()
    })

    it('adds a category and refuses duplicates', async () => {
      const s = useMonthlyBudgetsStore()
      s.start()
      s.select('2026-12')
      expect(await s.addCategory('2026-12', 'c1', '10.00')).toBe(true)
      expect(f.svc.addCategory).toHaveBeenCalledWith('u1', '2026-12', 'c1', 1000)
    })

    it('shows a message when the category has spending', async () => {
      const s = useMonthlyBudgetsStore()
      f.svc.removeCategory.mockRejectedValueOnce(new CategoryHasSpendingError())
      expect(await s.removeCategory('2026-12', 'c1')).toBe(false)
      expect(s.error).toMatch(/spending/i)
    })
  })
  describe('remove', () => {
    it('deletes the month through the service and clears the error', async () => {
      const s = useMonthlyBudgetsStore()
      s.error = 'old'
      expect(await s.remove('2026-12')).toBe(true)
      expect(f.svc.deleteMonth).toHaveBeenCalledWith('u1', '2026-12')
      expect(s.error).toBeNull()
    })

    it('shows a message when the month cannot be deleted', async () => {
      const s = useMonthlyBudgetsStore()
      f.svc.deleteMonth.mockRejectedValueOnce(new MonthHasSpendingError())
      expect(await s.remove('2026-11')).toBe(false)
      expect(s.error).toMatch(/cannot be deleted/i)
    })
  })
})
