import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import CardChargesView from './CardChargesView.vue'
import { useAuthStore } from '@/stores/auth'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import type { CardCharge, CardChargesService } from '@/services/cardChargesService'
import { setCardChargesService } from '@/stores/cardCharges'
import { setInstallmentProcessingService } from '@/stores/installmentPlans'

const display = reactive({ mdAndUp: true })
vi.mock('vuetify', async (orig) => ({ ...(await orig<typeof import('vuetify')>()), useDisplay: () => display }))
vi.mock('vue-router', () => ({ useRoute: () => ({ params: { cardId: 'k1' }, query: { month: '2026-12' } }) }))

const charge = (id: string, date: string, amounts: number[]): CardCharge => ({
  id, status: 'APPROVED', source: 'AI', merchant: `Shop ${id}`, date, monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CREDIT_CARD', creditCardId: 'k1', totalAmount: amounts.reduce((a, b) => a + b, 0),
  items: amounts.map((a, i) => ({ itemId: `${id}${i}`, description: `Item ${id}${i}`, quantity: 1, unitAmount: a, amount: a, categoryId: 'c1', aiConfidence: 1 })),
  createdAt: null, approvedAt: null,
})
const svc = { subscribe: vi.fn() } satisfies CardChargesService
const proc = { process: vi.fn(async () => {}) }
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const $$ = (id: string) => [...document.body.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[]

function mountView(items: CardCharge[], md = true) {
  display.mdAndUp = md
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  svc.subscribe.mockImplementation((_u: string, _c: string, _m: string, cb: (i: CardCharge[]) => void) => { cb(items); return () => {} })
  setCardChargesService(svc)
  setInstallmentProcessingService(proc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [{ id: 'c1', name: 'Groceries', icon: 'mdi-cart', color: '#0a0', active: true, createdAt: null }]
  useCreditCardsStore().items = [{ id: 'k1', name: 'Visa', bank: 'BBVA', last4: '4242', closingDay: 1, dueDay: 2, creditLimit: 1, active: true, createdAt: null }]
  return mount({ template: '<v-app><CardChargesView /></v-app>', components: { CardChargesView } }, { global: { plugins: [pinia] }, attachTo: document.body })
}

describe('CardChargesView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('subscribes for the card and month and shows the month total', async () => {
    mountView([charge('a', '2026-12-01', [1010, 749]), charge('b', '2026-12-05', [4500])])
    await flushPromises()
    expect(svc.subscribe).toHaveBeenCalledWith('u1', 'k1', '2026-12', expect.any(Function), expect.any(Function))
    expect($('month-total')!.textContent).toContain('62.59')
  })

  it.each([[true, 'charges-table'], [false, 'charges-list']])('renders rows with items and category (md=%s)', async (md, id) => {
    mountView([charge('a', '2026-12-01', [1010, 749])], md)
    await flushPromises()
    const root = $(id)!
    expect(root).not.toBeNull()
    expect(root.textContent).toContain('Shop a')
    expect(root.textContent).toContain('Item a0')
    expect(root.textContent).toContain('Groceries')
    expect(root.textContent).toContain('17.59')
  })

  it('lists newest first', async () => {
    mountView([charge('a', '2026-12-01', [1]), charge('b', '2026-12-09', [1])])
    await flushPromises()
    expect($$('charge-row').map((r) => r.textContent!.includes('Shop b'))).toEqual([true, false])
  })

  it('links back to the cards list', async () => {
    mountView([])
    await flushPromises()
    expect($('back-to-cards')).not.toBeNull()
  })

  it('shows an empty state', async () => {
    mountView([])
    await flushPromises()
    expect($('charges-empty')).not.toBeNull()
  })

  it('processes installments for the viewed month', async () => {
    mountView([])
    await flushPromises()
    expect(proc.process).toHaveBeenCalledWith('u1', 'k1', '2026-12')
  })
})
