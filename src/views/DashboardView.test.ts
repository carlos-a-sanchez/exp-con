import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import DashboardView from './DashboardView.vue'
import { setMonthlyBudgetService, useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useCategoriesStore } from '@/stores/categories'
import { useAuthStore } from '@/stores/auth'
import { useCreditCardsStore } from '@/stores/creditCards'
import type { MonthlyBudgetItem, MonthlyBudgetService } from '@/services/monthlyBudgetService'
import type { MonthlyBudgetCategory } from '@shared/types'

const cat = (id: string, name: string, active = true) => ({ id, name, icon: 'mdi-tag', color: '#2196F3', active, createdAt: null })
const month = (id: string, totalAllocated = 200000, totalSpent = 50000): MonthlyBudgetItem =>
  ({ id, month: id, totalAllocated, totalSpent, statusFlag: 'GREEN' })
const mc = (categoryId: string, allocatedAmount: number, spentAmount = 0): MonthlyBudgetCategory =>
  ({ categoryId, allocatedAmount, spentAmount, remainingAmount: allocatedAmount - spentAmount, flag: 'GREEN' })

let emitCategories: (c: MonthlyBudgetCategory[]) => void = () => {}
let initialCats: MonthlyBudgetCategory[] = []
const svc = {
  subscribeMonths: vi.fn(() => () => {}),
  subscribeCategories: vi.fn((_u: string, _m: string, onData: (c: MonthlyBudgetCategory[]) => void) => {
    emitCategories = onData
    onData(initialCats)
    return () => {}
  }),
  createMonth: vi.fn(async () => {}),
  setAllocation: vi.fn(async () => {}),
  addCategory: vi.fn(async () => {}),
  removeCategory: vi.fn(async () => {}),
  deleteMonth: vi.fn(async () => {}),
} satisfies MonthlyBudgetService

const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const text = (id: string) => $(id)?.textContent?.trim()

async function mountView(opts: { months?: MonthlyBudgetItem[]; categories?: MonthlyBudgetCategory[]; error?: string; loading?: boolean } = {}) {
  document.body.innerHTML = ''
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setMonthlyBudgetService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [cat('rent', 'Rent'), cat('food', 'Groceries'), cat('gym', 'Gym', false)]
  const store = useMonthlyBudgetsStore()
  store.items = opts.months ?? []
  store.loading = opts.loading ?? false
  store.error = opts.error ?? null
  initialCats = opts.categories ?? []
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  const w = mount({ template: '<v-app><DashboardView /></v-app>', components: { DashboardView } },
    { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return { w, store }
}

describe('DashboardView', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 6) }))
  afterEach(() => vi.useRealTimers())

  it('selects the current month by default and renders summary and cards', async () => {
    const { store } = await mountView({ months: [month('2026-10'), month('2026-12'), month('2026-11')], categories: [mc('food', 45000, 20000)] })
    expect(store.selected).toBe('2026-12')
    expect(text('summary-allocated')).toContain('2,000.00')
    expect(text('card-food')).toContain('Groceries')
  })

  it('falls back to the latest month when the current one is missing', async () => {
    const { store } = await mountView({ months: [month('2026-10'), month('2026-11')] })
    expect(store.selected).toBe('2026-11')
  })

  it('shows an empty state linking to Budgets when there are no months', async () => {
    await mountView()
    expect($('empty-state')).not.toBeNull()
    expect($('empty-budgets-link')!.getAttribute('href')).toBe('/budgets')
    expect($('dashboard-error')).toBeNull()
  })

  it('shows a skeleton while loading instead of the empty state', async () => {
    await mountView({ loading: true })
    expect(document.body.querySelector('.v-skeleton-loader')).not.toBeNull()
    expect($('empty-state')).toBeNull()
  })

  it('lists category cards alphabetically by name, unresolved ones last', async () => {
    await mountView({ months: [month('2026-12')], categories: [mc('rent', 100), mc('zzz', 100), mc('food', 100), mc('gym', 100)] })
    const ids = [...document.body.querySelectorAll('[data-testid^="card-"][data-testid$="rent"], [data-testid^="card-food"], [data-testid^="card-gym"], [data-testid^="card-zzz"]')]
    expect(ids.map((e) => e.getAttribute('data-testid'))).toEqual(['card-food', 'card-gym', 'card-rent', 'card-zzz'])
  })

  it('shows the credit cards section below the summary, with an empty state without cards', async () => {
    await mountView({ months: [month('2026-12')], categories: [mc('food', 100)] })
    expect($('card-balances-toggle')).toBeTruthy()
    expect($('balances-empty')).toBeNull()
    ;($('card-balances-toggle') as HTMLElement).click()
    await flushPromises()
    expect($('balances-empty')).toBeTruthy()
    expect($('dashboard-grid')).toBeTruthy()
  })

  it('shows an empty-category message with a zero summary', async () => {
    await mountView({ months: [month('2026-12', 0, 0)], categories: [] })
    expect($('empty-categories')).not.toBeNull()
    expect(text('summary-spent')).toContain('0.00')
  })

  it('shows a visible error', async () => {
    await mountView({ error: 'Could not load budgets. Please try again.' })
    expect(text('dashboard-error')).toContain('Could not load budgets')
  })

  it('shows an Inactive indicator for inactive categories', async () => {
    await mountView({ months: [month('2026-12')], categories: [mc('gym', 1000)] })
    expect(text('card-inactive')).toBe('Inactive')
  })

  it('updates cards and banner on a new snapshot without remounting', async () => {
    const { store } = await mountView({ months: [month('2026-12', 200000, 20000)], categories: [mc('food', 45000, 20000)] })
    expect(text('card-flag')).toContain('On track')
    store.items = [month('2026-12', 200000, 35000)]
    emitCategories([mc('food', 45000, 35000)])
    await flushPromises()
    expect(text('card-utilized')).toContain('350.00')
    expect(text('card-flag')).toContain('Warning')
    expect(text('summary-spent')).toContain('350.00')
  })

  it('keeps values unchanged when no snapshot arrives (drafts never write budgets)', async () => {
    await mountView({ months: [month('2026-12')], categories: [mc('food', 45000, 20000)] })
    const before = document.body.querySelector('[data-testid="dashboard-grid"]')!.innerHTML
    await flushPromises()
    expect(document.body.querySelector('[data-testid="dashboard-grid"]')!.innerHTML).toBe(before)
    expect(svc.subscribeCategories).toHaveBeenCalledTimes(1)
  })

  it('lays cards out as 1 column on xs and multi-column on md+', async () => {
    await mountView({ months: [month('2026-12')], categories: [mc('rent', 1000), mc('food', 1000), mc('gym', 1000)] })
    const cols = [...document.body.querySelectorAll('[data-testid="dashboard-grid"] > div')]
    expect(cols).toHaveLength(3)
    for (const c of cols) expect(c.className).toEqual(expect.stringMatching(/(?=.*\bv-col-12\b)(?=.*\bv-col-md-6\b)(?=.*\bv-col-lg-4\b)/))
  })
})
