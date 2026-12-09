import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import DraftReviewView from './DraftReviewView.vue'
import CategorySelector from '@/components/CategorySelector.vue'
import CreditCardSelector from '@/components/CreditCardSelector.vue'
import { setExpenseApprovalService, setExpenseDraftService, useDraftsStore } from '@/stores/drafts'
import { ApprovalError } from '@/services/expenseApprovalService'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import { useAuthStore } from '@/stores/auth'
import type { DraftItem, ExpenseDraftService } from '@/services/expenseDraftService'

const display = reactive({ mdAndUp: true })
vi.mock('vuetify', async (orig) => ({ ...(await orig<typeof import('vuetify')>()), useDisplay: () => display }))
const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({ useRoute: () => ({ params: { expenseId: 'd1' } }), useRouter: () => ({ push }) }))

const draft = (over: Partial<DraftItem> = {}): DraftItem => ({
  id: 'd1', status: 'DRAFT', source: 'AI', merchant: 'Store', date: '2026-11-30', monthKey: '2026-11',
  receiptImageUrl: 'users/u1/receipts/d1', paymentMethod: null, creditCardId: null, totalAmount: 1999,
  items: [
    { itemId: 'a', description: 'Milk', quantity: 1, unitAmount: 1250, amount: 1250, categoryId: null, aiConfidence: 1 },
    { itemId: 'b', description: 'Bread', quantity: 1, unitAmount: 749, amount: 749, categoryId: null, aiConfidence: 1 },
  ],
  createdAt: null, approvedAt: null, ...over,
})

const svc = {
  subscribeDrafts: vi.fn(() => () => {}),
  subscribeDraft: vi.fn(),
  save: vi.fn(async () => {}),
  createManual: vi.fn(async () => 'n1'),
  delete: vi.fn(async (_u: string, _i: string) => {}),
  getImageUrl: vi.fn(async (p: string) => `https://img/${p}`),
} satisfies ExpenseDraftService

const approveSvc = { approve: vi.fn(async (_u: string, _i: string) => {}) }

const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const $$ = (id: string) => [...document.body.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[]
const inputOf = (el: HTMLElement) => (el.tagName === 'INPUT' ? el : el.querySelector('input')) as HTMLInputElement
const type = async (el: HTMLElement, value: string) => {
  const i = inputOf(el)
  i.value = value
  i.dispatchEvent(new Event('input'))
  await flushPromises()
}

function mountView(doc: DraftItem | null = draft(), md = true) {
  display.mdAndUp = md
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  svc.subscribeDraft.mockImplementation((_u: string, _i: string, cb: (d: DraftItem | null) => void) => { cb(doc); return () => {} })
  setExpenseDraftService(svc)
  setExpenseApprovalService(approveSvc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [{ id: 'c1', name: 'Groceries', icon: 'mdi-cart', color: '#0a0', active: true, createdAt: null }]
  useCreditCardsStore().items = [{ id: 'k1', name: 'Visa', bank: 'BBVA', last4: '4242', closingDay: 1, dueDay: 2, creditLimit: 1, active: true, createdAt: null }]
  const wrapper = mount({ template: '<v-app><DraftReviewView /></v-app>', components: { DraftReviewView } },
    { global: { plugins: [pinia] }, attachTo: document.body })
  return { wrapper, store: useDraftsStore() }
}


describe('DraftReviewView editing', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('shows the items and total', async () => {
    mountView()
    await flushPromises()
    expect($$('item-card')).toHaveLength(2)
    expect($('total')!.textContent).toContain('19.99')
  })

  it('editing an amount updates the total immediately and exactly', async () => {
    const { store } = mountView()
    await flushPromises()
    await type($$('item-amount')[0], '10.10')
    expect($('total')!.textContent).toContain('17.59')
    expect(store.draft?.items[0].amount).toBe(1010)
  })

  it('invalid amount shows an error and keeps the stored amount', async () => {
    const { store } = mountView()
    await flushPromises()
    await type($$('item-amount')[0], 'abc')
    expect(document.body.textContent).toContain('Enter a valid amount')
    expect(store.draft?.items[0].amount).toBe(1250)
  })

  it('edits merchant, date and description', async () => {
    const { store } = mountView()
    await flushPromises()
    await type($('merchant-input')!, 'Other')
    await type($('date-input')!, '2026-12-01')
    await type($$('item-description')[0], 'Whole milk')
    expect(store.draft).toMatchObject({ merchant: 'Other', date: '2026-12-01', monthKey: '2026-12' })
    expect(store.draft?.items[0].description).toBe('Whole milk')
  })

  it('changes an item category on the draft only', async () => {
    const { wrapper, store } = mountView()
    await flushPromises()
    wrapper.findAllComponents(CategorySelector)[0].vm.$emit('update:modelValue', 'c1')
    await flushPromises()
    expect(store.draft?.items[0].categoryId).toBe('c1')
    expect(store.draft?.status).toBe('DRAFT')
  })

  it('adds and deletes items', async () => {
    const { store } = mountView()
    await flushPromises()
    $('add-item')!.click()
    await flushPromises()
    expect($$('item-card')).toHaveLength(3)
    $$('item-delete')[0].click()
    await flushPromises()
    expect(store.draft?.items).toHaveLength(2)
    expect(store.draft?.items.some((i) => i.itemId === 'a')).toBe(false)
  })

  it('shows not-found for a missing or approved draft', async () => {
    mountView(null)
    await flushPromises()
    expect($('draft-not-found')).not.toBeNull()
    expect($('merchant-input')).toBeNull()
  })
})

describe('DraftReviewView payment and approval', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  const complete = () => draft({
    paymentMethod: 'CASH',
    items: draft().items.map((i) => ({ ...i, categoryId: 'c1' })),
  })

  it('Approve is disabled for an incomplete draft and lists unmet conditions', async () => {
    mountView()
    await flushPromises()
    expect(($('approve') as HTMLButtonElement).disabled).toBe(true)
    expect($('approval-issues')!.textContent).toContain('category')
  })

  it('Approve is disabled with a message when an item uses an installment category', async () => {
    mountView(complete())
    useCategoriesStore().items = [{ id: 'c1', name: 'Cards', icon: 'mdi-cart', color: '#0a0', active: true, isInstallment: true, createdAt: null }]
    await flushPromises()
    expect(($('approve') as HTMLButtonElement).disabled).toBe(true)
    expect($('approval-issues')!.textContent).toMatch(/installment/i)
  })

  it('shows a back arrow that returns to the drafts list', async () => {
    mountView(complete())
    await flushPromises()
    expect($('back')!.getAttribute('aria-label')).toBe('Back')
    $('back')!.click()
    expect(push).toHaveBeenCalledWith({ name: 'drafts' })
  })

  it('Approve is enabled for a complete draft', async () => {
    mountView(complete())
    await flushPromises()
    expect(($('approve') as HTMLButtonElement).disabled).toBe(false)
    expect($('approval-issues')).toBeNull()
  })

  it('card selector only appears for Credit Card; Approve disabled until a card is chosen', async () => {
    const { wrapper, store } = mountView(complete())
    await flushPromises()
    expect(wrapper.findComponent(CreditCardSelector).exists()).toBe(false)
    $('pm-CREDIT_CARD')!.click()
    await flushPromises()
    expect(wrapper.findComponent(CreditCardSelector).exists()).toBe(true)
    expect(($('approve') as HTMLButtonElement).disabled).toBe(true)
    wrapper.findComponent(CreditCardSelector).vm.$emit('update:modelValue', 'k1')
    await flushPromises()
    expect(store.draft?.creditCardId).toBe('k1')
    expect(($('approve') as HTMLButtonElement).disabled).toBe(false)
  })

  it('switching to Cash clears the card', async () => {
    const { store } = mountView({ ...complete(), paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' })
    await flushPromises()
    $('pm-CASH')!.click()
    await flushPromises()
    expect(store.draft).toMatchObject({ paymentMethod: 'CASH', creditCardId: null })
  })

  it('Approve calls the approval service, then goes to Drafts with a confirmation', async () => {
    mountView(complete())
    await flushPromises()
    $('approve')!.click()
    await flushPromises()
    expect(approveSvc.approve).toHaveBeenCalledWith('u1', 'd1')
    expect(push).toHaveBeenCalledWith({ name: 'drafts', query: { approved: '1' } })
  })

  it('Approve is disabled while approving', async () => {
    let release = () => {}
    const { store } = mountView(complete())
    await flushPromises()
    approveSvc.approve.mockImplementationOnce(() => new Promise<void>((r) => { release = r }))
    $('approve')!.click()
    await flushPromises()
    expect(store.approving).toBe(true)
    expect(($('approve') as HTMLButtonElement).disabled).toBe(true)
    release()
    await flushPromises()
  })

  it('shows the error and keeps the draft open when approval fails', async () => {
    mountView(complete())
    await flushPromises()
    approveSvc.approve.mockRejectedValueOnce(new ApprovalError('BUDGET_MISSING', 'No budget exists for 2026-11; create it first.'))
    $('approve')!.click()
    await flushPromises()
    expect($('approve-error')!.textContent).toContain('No budget exists for 2026-11')
    expect(push).not.toHaveBeenCalled()
    expect(($('approve') as HTMLButtonElement).disabled).toBe(false)
  })

  it('zero items disables Approve and total is 0.00', async () => {
    mountView({ ...complete(), items: [], totalAmount: 0 })
    await flushPromises()
    expect(($('approve') as HTMLButtonElement).disabled).toBe(true)
    expect($('total')!.textContent).toContain('0.00')
  })
})

describe('DraftReviewView layout', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('md+: split pane with the image inline', async () => {
    mountView(draft(), true)
    await flushPromises()
    expect($('split-pane')).not.toBeNull()
    expect($('receipt-image')).not.toBeNull()
    expect($('image-thumb')).toBeNull()
  })

  it('xs: thumbnail opens a zoomable dialog above the item cards', async () => {
    mountView(draft(), false)
    await flushPromises()
    expect($('split-pane')).toBeNull()
    expect($('image-thumb')).not.toBeNull()
    $('image-thumb')!.click()
    await flushPromises()
    expect($('image-dialog')).not.toBeNull()
    expect($('zoom-in')).not.toBeNull()
  })

  it.each([true, false])('no image when receiptImageUrl is null (md=%s)', async (md) => {
    mountView(draft({ receiptImageUrl: null }), md)
    await flushPromises()
    expect($('receipt-image')).toBeNull()
    expect($('image-thumb')).toBeNull()
    expect($('merchant-input')).not.toBeNull()
  })
})

describe('DraftReviewView manual draft', () => {
  beforeEach(() => { document.body.innerHTML = '' })
  const manual = (over: Partial<DraftItem> = {}) => draft({ source: 'MANUAL', receiptImageUrl: null, merchant: '', items: [], totalAmount: 0, ...over })

  it.each([true, false])('has no image pane, thumbnail or Try Again (md=%s)', async (md) => {
    mountView(manual(), md)
    await flushPromises()
    expect($('split-pane')).toBeNull()
    expect($('image-thumb')).toBeNull()
    expect($('receipt-image')).toBeNull()
    expect(document.body.textContent).not.toMatch(/try again/i)
  })

  it('disables Approve for a new empty draft', async () => {
    mountView(manual())
    await flushPromises()
    expect(($('approve') as HTMLButtonElement).disabled).toBe(true)
    expect($('total')!.textContent).toContain('0.00')
  })

  it('disables Approve for Credit Card without a card', async () => {
    mountView(manual({
      merchant: 'Tips', paymentMethod: 'CREDIT_CARD',
      items: [{ itemId: 'a', description: 'Tip', quantity: 1, unitAmount: 500, amount: 500, categoryId: 'c1', aiConfidence: 0 }],
      totalAmount: 500,
    }))
    await flushPromises()
    expect(($('approve') as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('DraftReviewView delete', () => {
  beforeEach(() => { document.body.innerHTML = ''; push.mockClear() })

  it.each([[true], [false]])('offers Delete with a confirmation naming the draft (md=%s)', async (md) => {
    mountView(draft(), md)
    await flushPromises()
    $('delete-draft')!.click()
    await flushPromises()
    expect($('confirm-delete-dialog')!.textContent).toContain('Store')
    expect($('confirm-delete-dialog')!.textContent).toContain('19.99')
  })

  it('cancel does not delete', async () => {
    mountView()
    await flushPromises()
    $('delete-draft')!.click()
    await flushPromises()
    $('confirm-delete-cancel')!.click()
    await flushPromises()
    expect(svc.delete).not.toHaveBeenCalled()
  })

  it('confirm deletes and navigates to the drafts list with a notice', async () => {
    mountView()
    await flushPromises()
    $('delete-draft')!.click()
    await flushPromises()
    $('confirm-delete-confirm')!.click()
    await flushPromises()
    expect(svc.delete).toHaveBeenCalledWith('u1', 'd1')
    expect(push).toHaveBeenCalledWith({ name: 'drafts', query: { deleted: '1' } })
  })

  it('shows an error and stays when deletion fails', async () => {
    mountView()
    await flushPromises()
    svc.delete.mockRejectedValueOnce(new Error('x'))
    $('delete-draft')!.click()
    await flushPromises()
    $('confirm-delete-confirm')!.click()
    await flushPromises()
    expect(push).not.toHaveBeenCalled()
    expect($('delete-error')!.textContent).toMatch(/could not delete/i)
  })
})
