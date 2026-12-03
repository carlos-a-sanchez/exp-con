import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import BudgetsView from './BudgetsView.vue'
import CategorySelector from '@/components/CategorySelector.vue'
import { setMonthlyBudgetService, useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useBudgetTemplatesStore } from '@/stores/budgetTemplates'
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
} satisfies MonthlyBudgetService

const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const type = async (id: string, value: string) => {
  const input = document.body.querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
const click = async (id: string) => { $(id)!.click(); await flushPromises() }

async function mountView(opts: { months?: MonthlyBudgetItem[]; categories?: MonthlyBudgetCategory[]; error?: string } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setMonthlyBudgetService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [cat('rent', 'Rent'), cat('food', 'Groceries'), cat('gym', 'Gym', false), cat('fun', 'Fun')]
  useBudgetTemplatesStore().items = [{ id: 't1', name: 'Standard', categories: [{ categoryId: 'rent', defaultAmount: 100 }] }]
  const store = useMonthlyBudgetsStore()
  store.items = opts.months ?? []
  currentCats = opts.categories ?? []
  store.error = opts.error ?? null
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  const w = mount({ template: '<v-app><BudgetsView /></v-app>', components: { BudgetsView } },
    { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return { w, store }
}

describe('BudgetsView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('keeps the manage links and shows an empty state with a create action', async () => {
    await mountView()
    expect($('manage-templates')).not.toBeNull()
    expect($('manage-categories')).not.toBeNull()
    expect($('empty-state')).not.toBeNull()
    expect($('create-month')).not.toBeNull()
  })

  it('shows a load error and no months', async () => {
    await mountView({ error: 'Could not load budgets. Please try again.' })
    expect($('budget-error')!.textContent).toContain('Could not load budgets')
    expect($('month-select')).toBeNull()
  })

  it('selects the newest month by default and shows its rows with resolved names and formatted amounts', async () => {
    const { store } = await mountView({ months: [month('2026-11'), month('2026-12')], categories: [mc('rent', 150000), mc('food', 450050, 100000)] })
    expect(store.selected).toBe('2026-12')
    expect(svc.subscribeCategories).toHaveBeenCalledWith('u1', '2026-12', expect.any(Function), expect.any(Function))
    expect($('month-total')!.textContent).toContain('1,950,050.00')
    expect($('cat-food')!.textContent).toContain('Groceries')
    expect($('cat-food')!.textContent).toContain('4,500.50')
    expect($('cat-food')!.textContent).toContain('1,000.00')
  })

  it('flags inactive categories', async () => {
    await mountView({ months: [month('2026-12')], categories: [mc('gym', 100)] })
    expect($('inactive-gym')).not.toBeNull()
  })

  it('creates a month from a template', async () => {
    await mountView({ months: [month('2026-11')] })
    await click('create-month')
    await type('new-month-key', '2026-12')
    await click('mode-template')
    await click('confirm-create')
    expect(svc.createMonth).toHaveBeenCalledWith('u1', '2026-12', { kind: 'template', categories: [{ categoryId: 'rent', defaultAmount: 100 }] })
  })

  it('clones and creates blank months', async () => {
    await mountView({ months: [month('2026-11')] })
    await click('create-month')
    await type('new-month-key', '2026-12')
    await click('mode-clone')
    await click('confirm-create')
    expect(svc.createMonth).toHaveBeenCalledWith('u1', '2026-12', { kind: 'clone', from: '2026-11' })
    await click('create-month')
    await type('new-month-key', '2027-01')
    await click('mode-blank')
    await click('confirm-create')
    expect(svc.createMonth).toHaveBeenLastCalledWith('u1', '2027-01', { kind: 'blank' })
  })

  it('shows invalid-key and duplicate-month messages without writing', async () => {
    await mountView({ months: [month('2026-11')] })
    await click('create-month')
    await type('new-month-key', '2026-13')
    await click('mode-blank')
    await click('confirm-create')
    expect($('create-error')!.textContent).toMatch(/YYYY-MM/)
    await type('new-month-key', '2026-11')
    await click('confirm-create')
    expect($('create-error')!.textContent).toMatch(/already exists/i)
    expect(svc.createMonth).not.toHaveBeenCalled()
  })

  it('saves an edited allocation in cents and rejects invalid text inline', async () => {
    await mountView({ months: [month('2026-12')], categories: [mc('food', 450050)] })
    await type('alloc-food', '5000.00')
    await click('save-food')
    expect(svc.setAllocation).toHaveBeenCalledWith('u1', '2026-12', 'food', 500000)
    await type('alloc-food', '1.234')
    await click('save-food')
    expect($('cat-food')!.textContent).toMatch(/valid amount/i)
    expect(svc.setAllocation).toHaveBeenCalledTimes(1)
  })

  it('adds a category from the catalog and removes one', async () => {
    const { w } = await mountView({ months: [month('2026-12')], categories: [mc('food', 100)] })
    w.findComponent(CategorySelector).vm.$emit('update:modelValue', 'fun')
    await flushPromises()
    await type('add-amount', '10.00')
    await click('add-category')
    expect(svc.addCategory).toHaveBeenCalledWith('u1', '2026-12', 'fun', 1000)
    await click('remove-food')
    expect(svc.removeCategory).toHaveBeenCalledWith('u1', '2026-12', 'food')
  })
})
