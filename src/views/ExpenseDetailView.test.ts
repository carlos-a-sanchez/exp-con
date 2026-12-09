import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ExpenseDetailView from './ExpenseDetailView.vue'
import { useExpensesStore } from '@/stores/expenses'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import type { ExpenseListItem } from '@/services/expenseListService'

const route = vi.hoisted(() => ({ params: { expenseId: 'a' } as Record<string, string> }))
vi.mock('vue-router', () => ({ useRoute: () => route, RouterLink: { props: ['to'], template: '<a :href="to" data-testid="back-link"><slot /></a>' } }))

const exp: ExpenseListItem = {
  id: 'a', status: 'APPROVED', source: 'AI', merchant: 'Corner Shop', date: '2026-12-01', monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CREDIT_CARD', creditCardId: 'k1', totalAmount: 1759,
  items: [
    { itemId: 'i1', description: 'Milk', quantity: 1, unitAmount: 1010, amount: 1010, categoryId: 'c1', aiConfidence: 1 },
    { itemId: 'i2', description: 'Bread', quantity: 1, unitAmount: 749, amount: 749, categoryId: 'c1', aiConfidence: 1 },
  ],
  createdAt: null, approvedAt: null,
}
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

async function mountView(items: ExpenseListItem[], loading = false) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const s = useExpensesStore()
  s.items = items
  s.loading = loading
  useCategoriesStore().items = [{ id: 'c1', name: 'Groceries', icon: 'mdi-cart', color: '#0a0', active: true, createdAt: null }]
  useCreditCardsStore().items = [{ id: 'k1', name: 'Visa', bank: 'BBVA', last4: '4242', closingDay: 1, dueDay: 2, creditLimit: 1, active: true, createdAt: null }]
  mount({ template: '<v-app><ExpenseDetailView /></v-app>', components: { ExpenseDetailView } }, { global: { plugins: [pinia] }, attachTo: document.body })
  await flushPromises()
}

describe('ExpenseDetailView', () => {
  beforeEach(() => { document.body.innerHTML = ''; route.params = { expenseId: 'a' } })

  it('shows merchant, date, total, payment method, card and items with resolved category', async () => {
    await mountView([exp])
    const t = document.body.textContent!
    for (const s of ['Corner Shop', '2026-12-01', '17.59', 'Credit card', 'Visa', 'Milk', 'Bread', 'Groceries', '10.10', '7.49']) expect(t).toContain(s)
  })

  it('shows an installment payment read-only with its plan description', async () => {
    await mountView([{ ...exp, source: 'INSTALLMENT', merchant: 'Laptop', paymentMethod: 'DEBIT_CARD', creditCardId: null, installmentPlanId: 'p1', totalAmount: 50000,
      items: [{ itemId: 'installment', description: 'Laptop', quantity: 1, unitAmount: 50000, amount: 50000, categoryId: 'c1', aiConfidence: 1 }] }])
    const t = document.body.textContent!
    for (const s of ['Laptop', 'Installment payment', 'Debit card', '500.00']) expect(t).toContain(s)
    expect(document.body.querySelectorAll('button, [role="button"]')).toHaveLength(0)
  })

  it('offers no edit, approve or delete actions', async () => {
    await mountView([exp])
    expect(document.body.querySelectorAll('input, textarea')).toHaveLength(0)
    expect(document.body.querySelectorAll('button, [role="button"]')).toHaveLength(0)
    expect(document.body.textContent).not.toMatch(/approve|delete|\bedit\b/i)
  })

  it.each([[[]], [[{ ...exp, status: 'DRAFT' as const }]]])('shows not-found for missing or draft expenses', async (items) => {
    await mountView(items as ExpenseListItem[])
    expect($('expense-not-found')).not.toBeNull()
    expect($('back-link')).not.toBeNull()
  })

  it('shows a skeleton while loading instead of not-found', async () => {
    await mountView([], true)
    expect($('expense-not-found')).toBeNull()
  })
})
