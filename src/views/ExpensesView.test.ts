import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import ExpensesView from './ExpensesView.vue'
import { useExpensesStore } from '@/stores/expenses'
import { useCreditCardsStore } from '@/stores/creditCards'
import { setExpenseDraftService } from '@/stores/drafts'
import { useAuthStore } from '@/stores/auth'
import { setInstallmentPlanService } from '@/stores/installmentPlans'
import { setInstallmentPaymentService } from '@/stores/installmentPayments'
import type { ExpenseListItem } from '@/services/expenseListService'

const push = vi.fn()
const display = reactive({ mdAndUp: true })
vi.mock('vuetify', async (orig) => ({ ...(await orig<typeof import('vuetify')>()), useDisplay: () => display }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push, back: vi.fn() }) }))

const exp = (id: string, over: Partial<ExpenseListItem> = {}): ExpenseListItem => ({
  id, status: 'APPROVED', source: 'AI', merchant: `Shop ${id}`, date: '2026-12-01', monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CASH', creditCardId: null, totalAmount: 1010, items: [], createdAt: { seconds: 1, nanoseconds: 0 }, approvedAt: null, ...over,
})
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const $$ = (id: string) => [...document.body.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[]

const svc = {
  subscribeDrafts: vi.fn(() => () => {}), subscribeDraft: vi.fn(() => () => {}), save: vi.fn(async () => {}),
  createManual: vi.fn(async () => 'n1'), delete: vi.fn(async (_u: string, _i: string) => {}), getImageUrl: vi.fn(async () => ''),
}

async function mountView(items: ExpenseListItem[], md = true) {
  display.mdAndUp = md
  const pinia = createPinia()
  setActivePinia(pinia)
  setExpenseDraftService(svc as never)
  setInstallmentPlanService({ subscribe: vi.fn(() => () => {}), create: vi.fn(), update: vi.fn(), archive: vi.fn() } as never)
  setInstallmentPaymentService({ pay: vi.fn(async () => 'e1') })
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useExpensesStore().items = items
  useCreditCardsStore().items = [{ id: 'k1', name: 'Visa', bank: 'BBVA', last4: '4242', closingDay: 1, dueDay: 2, creditLimit: 1, active: true, createdAt: null }]
  const w = mount({ template: '<v-app><ExpensesView /></v-app>', components: { ExpensesView } }, { global: { plugins: [pinia] }, attachTo: document.body })
  await flushPromises()
  return { w, store: useExpensesStore() }
}

describe('ExpensesView', () => {
  beforeEach(() => { document.body.innerHTML = ''; push.mockClear() })

  it('lists only approved expenses by default', async () => {
    await mountView([exp('a'), exp('d', { status: 'DRAFT' })])
    expect($$('expense-row').map((r) => r.textContent)).toEqual([expect.stringContaining('Shop a')])
    expect($('status-approved')!.className).toContain('v-btn--active')
  })

  it('shows drafts, and all with status chips', async () => {
    const { store } = await mountView([exp('a'), exp('d', { status: 'DRAFT' })])
    $('status-draft')!.click()
    await flushPromises()
    expect(store.filters.status).toBe('DRAFT')
    expect($$('expense-row')).toHaveLength(1)
    expect($$('expense-row')[0].textContent).toContain('Draft')
    $('status-all')!.click()
    await flushPromises()
    const rows = $$('expense-row')
    expect(rows).toHaveLength(2)
    expect(rows.map((r) => r.textContent).join()).toMatch(/Approved/)
  })

  it('filters by month and shows the exact total in cents', async () => {
    const { store } = await mountView([exp('a', { totalAmount: 1010 }), exp('b', { totalAmount: 2020 }), exp('n', { monthKey: '2026-11', totalAmount: 99 })])
    expect($('expenses-total')!.textContent).toContain('31.29')
    store.filters.month = '2026-12'
    await flushPromises()
    expect($$('expense-row')).toHaveLength(2)
    expect($('expenses-total')!.textContent).toContain('30.30')
  })

  it('shows placeholder merchant, source chip and card name', async () => {
    await mountView([exp('a', { merchant: '', source: 'MANUAL', paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' })])
    const t = $$('expense-row')[0].textContent!
    expect(t).toContain('(No merchant)')
    expect(t).toContain('Manual')
    expect(t).toContain('Visa')
    expect(t).toContain('Approved')
  })

  it('shows a back arrow that returns to the dashboard when there is no history', async () => {
    await mountView([exp('a')])
    expect($('back')!.getAttribute('aria-label')).toBe('Back')
    $('back')!.click()
    expect(push).toHaveBeenCalledWith({ name: 'dashboard' })
  })

  it('shows a Pay installment button that opens the payment dialog', async () => {
    await mountView([exp('a')])
    const btn = $('pay-installment')
    expect(btn).toBeTruthy()
    expect(btn!.textContent).toContain('Pay installment')
    expect($('pay-submit')).toBeNull()
    btn!.click()
    await flushPromises()
    expect($('pay-submit')).toBeTruthy()
  })

  it.each([[true], [false]])('shows an Installment chip and no actions on installment rows (md=%s)', async (md) => {
    await mountView([exp('i', { source: 'INSTALLMENT', merchant: 'Laptop', totalAmount: 50000, installmentPlanId: 'p1' })], md)
    const row = $$('expense-row')[0]
    expect(row.textContent).toContain('Installment')
    expect(row.textContent).toContain('Approved')
    expect(row.querySelector('[data-testid="delete-row"]')).toBeNull()
  })

  it('offers Installment in the source filter and filters by it', async () => {
    const { store } = await mountView([exp('a', { totalAmount: 1010 }), exp('i', { source: 'INSTALLMENT', totalAmount: 50000 })])
    expect($('expenses-total')!.textContent).toContain('510.10')
    store.filters.source = 'INSTALLMENT'
    await flushPromises()
    expect($$('expense-row')).toHaveLength(1)
    expect($('expenses-total')!.textContent).toContain('500.00')
  })

  it('shows an empty state when nothing matches', async () => {
    await mountView([])
    expect($('expenses-empty')).not.toBeNull()
    expect($('expenses-total')!.textContent).toContain('0.00')
  })

  it('opens drafts in review and approved expenses in the read-only detail', async () => {
    const { store } = await mountView([exp('a'), exp('d', { status: 'DRAFT' })])
    store.filters.status = 'ALL'
    await flushPromises()
    for (const r of $$('expense-row')) r.click()
    expect(push).toHaveBeenCalledWith('/expenses/a')
    expect(push).toHaveBeenCalledWith('/drafts/d')
  })

  it.each([[true, 'expenses-table', 'expenses-list'], [false, 'expenses-list', 'expenses-table']])('uses the right layout (md=%s)', async (md, yes, no) => {
    await mountView([exp('a')], md)
    expect($(yes)).not.toBeNull()
    expect($(no)).toBeNull()
  })

  it('shows a load error', async () => {
    const { store } = await mountView([])
    store.error = 'Could not load expenses. Please try again.'
    await flushPromises()
    expect($('expenses-error')).not.toBeNull()
  })

  describe.each([[true], [false]])('delete (md=%s)', (md) => {
    beforeEach(() => svc.delete.mockClear())

    it('offers Delete on DRAFT rows only', async () => {
      const { store } = await mountView([exp('a'), exp('d', { status: 'DRAFT' })], md)
      store.filters.status = 'ALL'
      await flushPromises()
      const rows = $$('expense-row')
      expect(rows).toHaveLength(2)
      expect(rows.map((r) => !!r.querySelector('[data-testid="delete-row"]'))).toEqual(rows.map((r) => r.textContent!.includes('Draft')))
      expect($$('delete-row')).toHaveLength(1)
    })

    it('confirms and deletes a draft row without opening it', async () => {
      const { store } = await mountView([exp('d', { status: 'DRAFT' })], md)
      store.filters.status = 'DRAFT'
      await flushPromises()
      $$('delete-row')[0].click()
      await flushPromises()
      expect(push).not.toHaveBeenCalled()
      expect($('confirm-delete-dialog')!.textContent).toContain('Shop d')
      $('confirm-delete-confirm')!.click()
      await flushPromises()
      expect(svc.delete).toHaveBeenCalledWith('u1', 'd')
    })

    it('cancel keeps the draft', async () => {
      const { store } = await mountView([exp('d', { status: 'DRAFT' })], md)
      store.filters.status = 'DRAFT'
      await flushPromises()
      $$('delete-row')[0].click()
      await flushPromises()
      $('confirm-delete-cancel')!.click()
      await flushPromises()
      expect(svc.delete).not.toHaveBeenCalled()
    })

    it('never offers Delete for approved rows', async () => {
      await mountView([exp('a')], md)
      expect($$('delete-row')).toHaveLength(0)
    })
  })
})
