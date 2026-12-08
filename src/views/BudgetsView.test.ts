import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { createRouter, createMemoryHistory } from 'vue-router'
import BudgetsView from './BudgetsView.vue'
import { setMonthlyBudgetService, useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useBudgetTemplatesStore } from '@/stores/budgetTemplates'
import { useAuthStore } from '@/stores/auth'
import { MonthHasSpendingError, type MonthlyBudgetItem, type MonthlyBudgetService } from '@/services/monthlyBudgetService'

const display = reactive({ xs: false, mdAndUp: true })
vi.mock('vuetify', async (orig) => ({ ...(await orig<typeof import('vuetify')>()), useDisplay: () => display }))

const month = (id: string, totalAllocated = 1950050, totalSpent = 0, statusFlag: MonthlyBudgetItem['statusFlag'] = 'GREEN'): MonthlyBudgetItem =>
  ({ id, month: id, totalAllocated, totalSpent, statusFlag })

const svc = {
  subscribeMonths: vi.fn(() => () => {}),
  subscribeCategories: vi.fn(() => () => {}),
  createMonth: vi.fn(async () => {}),
  setAllocation: vi.fn(async () => {}),
  addCategory: vi.fn(async () => {}),
  removeCategory: vi.fn(async () => {}),
  deleteMonth: vi.fn(async () => {}),
} satisfies MonthlyBudgetService

const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const rowIds = () => [...document.body.querySelectorAll('[data-testid^="month-row-"]')].map((e) => e.getAttribute('data-testid')!.replace('month-row-', ''))
const type = async (id: string, value: string) => {
  const input = document.body.querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
const click = async (id: string) => { $(id)!.click(); await flushPromises() }

async function mountView(opts: { months?: MonthlyBudgetItem[]; error?: string; md?: boolean } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  display.mdAndUp = opts.md ?? true
  display.xs = !display.mdAndUp
  setMonthlyBudgetService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useBudgetTemplatesStore().items = [{ id: 't1', name: 'Standard', categories: [{ categoryId: 'rent', defaultAmount: 100 }] }]
  const store = useMonthlyBudgetsStore()
  store.items = opts.months ?? []
  store.error = opts.error ?? null
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  const w = mount({ template: '<v-app><BudgetsView /></v-app>', components: { BudgetsView } },
    { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return { w, store, router }
}

describe('BudgetsView list', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('shows an empty state with an add-budget action and the manage buttons', async () => {
    await mountView()
    expect($('empty-state')).not.toBeNull()
    expect($('create-month')).not.toBeNull()
    expect($('manage-templates')).not.toBeNull()
    expect($('manage-categories')).not.toBeNull()
  })

  it('shows a load error and no months', async () => {
    await mountView({ error: 'Could not load budgets. Please try again.' })
    expect($('budget-error')!.textContent).toContain('Could not load budgets')
    expect(rowIds()).toEqual([])
  })

  it.each([[true], [false]])('lists months newest first with exact cents and flag (md=%s)', async (md) => {
    await mountView({ md, months: [month('2026-10'), month('2026-12'), month('2026-11', 1950050, 200000, 'YELLOW')] })
    expect(rowIds()).toEqual(['2026-12', '2026-11', '2026-10'])
    const r12 = $('month-row-2026-12')!.textContent!
    expect(r12).toContain('19,500.50')
    expect(r12).toContain('0.00')
    expect(r12).toContain('GREEN')
    const r11 = $('month-row-2026-11')!.textContent!
    expect(r11).toContain('2,000.00')
    expect(r11).toContain('17,500.50')
    expect(r11).toContain('YELLOW')
  })

  it('uses a data table on md+ and a list on xs', async () => {
    await mountView({ md: true, months: [month('2026-12')] })
    expect($('budgets-table')).not.toBeNull()
    expect($('budgets-list')).toBeNull()
    document.body.innerHTML = ''
    await mountView({ md: false, months: [month('2026-12')] })
    expect($('budgets-list')).not.toBeNull()
    expect($('budgets-table')).toBeNull()
  })

  it.each([[true], [false]])('opens the month detail when a row is selected (md=%s)', async (md) => {
    const { router } = await mountView({ md, months: [month('2026-11'), month('2026-12')] })
    await click('month-row-2026-11')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/budgets/2026-11'))
  })

  it('creates a month from a template via add budget', async () => {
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

  describe('delete', () => {
    it.each([[true], [false]])('confirms by name then deletes without opening the month (md=%s)', async (md) => {
      const { router } = await mountView({ md, months: [month('2026-12')] })
      await click('delete-2026-12')
      expect($('confirm-delete-dialog')!.textContent).toContain('2026-12')
      await click('confirm-delete-confirm')
      expect(svc.deleteMonth).toHaveBeenCalledWith('u1', '2026-12')
      expect(router.currentRoute.value.path).toBe('/')
    })

    it('removes nothing when the confirmation is cancelled', async () => {
      await mountView({ months: [month('2026-12')] })
      await click('delete-2026-12')
      await click('confirm-delete-cancel')
      expect(svc.deleteMonth).not.toHaveBeenCalled()
    })

    it('disables delete for a month with spending', async () => {
      await mountView({ months: [month('2026-11', 1950050, 200000)] })
      expect(($('delete-2026-11') as HTMLButtonElement).disabled).toBe(true)
      expect(svc.deleteMonth).not.toHaveBeenCalled()
    })

    it('shows the blocked message when the service rejects the delete', async () => {
      await mountView({ months: [month('2026-10')] })
      svc.deleteMonth.mockRejectedValueOnce(new MonthHasSpendingError())
      await click('delete-2026-10')
      await click('confirm-delete-confirm')
      expect($('budget-error')!.textContent).toMatch(/cannot be deleted/i)
    })
  })
})
