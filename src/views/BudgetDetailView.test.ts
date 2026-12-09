import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import BudgetDetailView from './BudgetDetailView.vue'
import CategorySelector from '@/components/CategorySelector.vue'
import { setMonthlyBudgetService, useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useCategoriesStore } from '@/stores/categories'
import { useAuthStore } from '@/stores/auth'
import type { MonthlyBudgetItem, MonthlyBudgetService } from '@/services/monthlyBudgetService'
import type { MonthlyBudgetCategory } from '@shared/types'

const cat = (id: string, name: string, active = true) => ({ id, name, icon: 'mdi-tag', color: '#2196F3', active, createdAt: null })
const month = (id: string, totalAllocated = 195005000): MonthlyBudgetItem => ({ id, month: id, totalAllocated, totalSpent: 0, statusFlag: 'GREEN' })
const mc = (categoryId: string, allocatedAmount: number, spentAmount = 0): MonthlyBudgetCategory =>
  ({ categoryId, allocatedAmount, spentAmount, remainingAmount: allocatedAmount - spentAmount, flag: 'GREEN' })

let currentCats: MonthlyBudgetCategory[] = []
const svc = {
  subscribeMonths: vi.fn(() => () => {}),
  subscribeCategories: vi.fn((_u: string, _m: string, onData: (c: MonthlyBudgetCategory[]) => void) => { onData(currentCats); return () => {} }),
  createMonth: vi.fn(async () => {}),
  setAllocation: vi.fn(async () => {}),
  addCategory: vi.fn(async () => {}),
  removeCategory: vi.fn(async () => {}),
  deleteMonth: vi.fn(async () => {}),
} satisfies MonthlyBudgetService

const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const type = async (id: string, value: string) => {
  const input = document.body.querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
const click = async (id: string) => { $(id)!.click(); await flushPromises() }

async function mountView(path: string, opts: { months?: MonthlyBudgetItem[]; categories?: MonthlyBudgetCategory[] } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setMonthlyBudgetService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [cat('rent', 'Rent'), cat('food', 'Groceries'), cat('gym', 'Gym', false), cat('fun', 'Fun')]
  const store = useMonthlyBudgetsStore()
  store.items = opts.months ?? []
  currentCats = opts.categories ?? []
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/budgets', name: 'budgets', component: { template: '<div />' } },
      { path: '/budgets/:month', name: 'budget-detail', component: BudgetDetailView },
    ],
  })
  await router.push(path)
  const w = mount({ template: '<v-app><router-view /></v-app>' }, { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return { w, store, router }
}

describe('BudgetDetailView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('selects the route month and shows its rows with resolved names and formatted amounts', async () => {
    const { store } = await mountView('/budgets/2026-11', { months: [month('2026-11'), month('2026-12')], categories: [mc('rent', 150000), mc('food', 450050, 100000)] })
    expect(store.selected).toBe('2026-11')
    expect(svc.subscribeCategories).toHaveBeenCalledWith('u1', '2026-11', expect.any(Function), expect.any(Function))
    expect($('month-total')!.textContent).toContain('1,950,050.00')
    expect($('cat-food')!.textContent).toContain('Groceries')
    expect($('cat-food')!.textContent).toContain('4,500.50')
    expect($('cat-food')!.textContent).toContain('1,000.00')
  })

  it('shows the percentage spent per category and for the month', async () => {
    await mountView('/budgets/2026-12', {
      months: [{ ...month('2026-12', 400000), totalSpent: 93750 }],
      categories: [{ ...mc('rent', 400000, 93750), installmentsAmount: 93750 }, mc('food', 100000)],
    })
    expect($('percent-rent')!.textContent).toContain('23%')
    expect($('percent-food')!.textContent).toContain('0%')
    expect($('percent-month')!.textContent).toContain('23%')
  })

  it('shows installments per category and keeps legacy rows clean', async () => {
    await mountView('/budgets/2026-12', {
      months: [month('2026-12')],
      categories: [{ ...mc('rent', 100000, 20000), installmentsAmount: 50000, remainingAmount: 30000 }, mc('food', 100000)],
    })
    expect($('installments-rent')!.textContent).toContain('500.00')
    expect($('cat-rent')!.textContent).toContain('300.00')
    expect($('installments-food')).toBeNull()
    expect(($('remove-rent') as HTMLButtonElement).disabled).toBe(true)
  })

  it('links back to the list', async () => {
    await mountView('/budgets/2026-12', { months: [month('2026-12')] })
    expect($('back-to-budgets')).not.toBeNull()
  })

  it('shows a not-found message with a link back for an unknown month and writes nothing', async () => {
    const { store } = await mountView('/budgets/2027-01', { months: [month('2026-12')] })
    expect($('month-not-found')).not.toBeNull()
    expect($('back-to-budgets')).not.toBeNull()
    expect(store.selected).toBeNull()
    expect(svc.setAllocation).not.toHaveBeenCalled()
  })

  it('flags inactive categories', async () => {
    await mountView('/budgets/2026-12', { months: [month('2026-12')], categories: [mc('gym', 100)] })
    expect($('inactive-gym')).not.toBeNull()
  })

  it('saves an edited allocation in cents and rejects invalid text inline', async () => {
    await mountView('/budgets/2026-12', { months: [month('2026-12')], categories: [mc('food', 450050)] })
    await type('alloc-food', '5000.00')
    await click('save-food')
    expect(svc.setAllocation).toHaveBeenCalledWith('u1', '2026-12', 'food', 500000)
    await type('alloc-food', '1.234')
    await click('save-food')
    expect($('cat-food')!.textContent).toMatch(/valid amount/i)
    expect(svc.setAllocation).toHaveBeenCalledTimes(1)
  })

  it('adds a category from the catalog and removes one', async () => {
    const { w } = await mountView('/budgets/2026-12', { months: [month('2026-12')], categories: [mc('food', 100)] })
    w.findComponent(CategorySelector).vm.$emit('update:modelValue', 'fun')
    await flushPromises()
    await type('add-amount', '10.00')
    await click('add-category')
    expect(svc.addCategory).toHaveBeenCalledWith('u1', '2026-12', 'fun', 1000)
    await click('remove-food')
    expect(svc.removeCategory).toHaveBeenCalledWith('u1', '2026-12', 'food')
  })
  describe('alphabetical order', () => {
    const rowIds = () => [...document.body.querySelectorAll('[data-testid^="cat-"]')].map((e) => e.getAttribute('data-testid')!.slice(4))

    it('lists rows sorted by resolved name', async () => {
      await mountView('/budgets/2026-12', { months: [month('2026-12')], categories: [mc('rent', 1), mc('gym', 1), mc('food', 1), mc('fun', 1)] })
      expect(rowIds()).toEqual(['fun', 'food', 'gym', 'rent'])
    })

    it('places an added category and a renamed category in alphabetical position', async () => {
      const { store } = await mountView('/budgets/2026-12', { months: [month('2026-12')], categories: [mc('rent', 1), mc('food', 1)] })
      expect(rowIds()).toEqual(['food', 'rent'])
      store.categories = [...store.categories, mc('fun', 1)]
      await flushPromises()
      expect(rowIds()).toEqual(['fun', 'food', 'rent'])
      const cats = useCategoriesStore()
      cats.items = cats.items.map((c) => (c.id === 'rent' ? { ...c, name: 'Apartment' } : c))
      await flushPromises()
      expect(rowIds()).toEqual(['rent', 'fun', 'food'])
    })

    it('keeps the order when an allocation is edited and lists unresolved categories last', async () => {
      await mountView('/budgets/2026-12', { months: [month('2026-12')], categories: [mc('ghost', 1), mc('rent', 1), mc('food', 1)] })
      expect(rowIds()).toEqual(['food', 'rent', 'ghost'])
      await type('alloc-food', '9999.00')
      await click('save-food')
      expect(rowIds()).toEqual(['food', 'rent', 'ghost'])
    })

    it('performs no writes just by rendering sorted', async () => {
      await mountView('/budgets/2026-12', { months: [month('2026-12')], categories: [mc('rent', 1), mc('food', 1)] })
      for (const f of [svc.setAllocation, svc.addCategory, svc.removeCategory, svc.createMonth, svc.deleteMonth]) expect(f).not.toHaveBeenCalled()
    })
  })
})
