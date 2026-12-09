import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { VDialog } from 'vuetify/components'
import CardsView from './CardsView.vue'
import { useCreditCardsStore, setCreditCardService } from '@/stores/creditCards'
import { useAuthStore } from '@/stores/auth'
import { setCardStatementsService } from '@/stores/cardStatements'
import type { CardStatements, CardStatementsService } from '@/services/cardStatementsService'
import type { CreditCardService } from '@/services/creditCardService'

const card = (id: string, name: string, active = true) =>
  ({ id, name, bank: 'BBVA', last4: '4242', closingDay: 15, dueDay: 5, creditLimit: 5000000, active, createdAt: null })

const svc = {
  subscribe: vi.fn(() => () => {}),
  create: vi.fn(async () => 'n'),
  update: vi.fn(async () => {}),
  archive: vi.fn(async () => {}),
} satisfies CreditCardService

const stmtSvc = { subscribe: vi.fn((_u: string, _c: string[], _m: string, onData: (s: CardStatements) => void) => {
  onData({ '1': { previousRevolvingBalance: 0, currentRevolvingCharges: 10000, totalInstallmentsDue: 50000, totalStatementBalance: 60000 } })
  return () => {}
}) } satisfies CardStatementsService

const body = () => document.body
const $ = (id: string) => body().querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const type = async (id: string, value: string) => {
  const input = body().querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
const fillValid = async () => {
  await type('card-name', '  Visa Gold ')
  await type('card-bank', 'BBVA')
  await type('card-last4', '4242')
  await type('card-closing', '15')
  await type('card-due', '5')
  await type('card-limit', '50000')
}

function mountView(items = [card('1', 'Visa'), card('2', 'Old', false)]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setCreditCardService(svc)
  setCardStatementsService(stmtSvc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCreditCardsStore().items = items
  return mount({ template: '<v-app><CardsView /></v-app>', components: { CardsView } },
    { global: { plugins: [pinia] }, attachTo: body() })
}

const openCreate = async () => { $('add-card')!.click(); await flushPromises() }

const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))

describe('CardsView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('shows an empty state with an add action', () => {
    mountView([])
    expect($('empty-state')).toBeTruthy()
    expect($('add-card')).toBeTruthy()
  })

  it('lists active cards with masked last4, days and formatted limit; hides archived', () => {
    mountView()
    const text = $('card-list')!.textContent!
    expect(text).toContain('Visa')
    expect(text).toContain('BBVA')
    expect(text).toContain('•••• 4242')
    expect(text).toContain('15')
    expect(text).toContain('50,000.00')
    expect(text).not.toContain('Old')
  })

  it('opens the card charges drill-down', async () => {
    mountView()
    const btn = body().querySelector('[data-testid^="charges-"]') as HTMLElement
    btn.click()
    await flushPromises()
    expect(push).toHaveBeenCalledWith({ name: 'card-charges', params: { cardId: expect.any(String) } })
  })

  it('shows the statement balance for the selected month and updates on change', async () => {
    mountView()
    await flushPromises()
    expect(stmtSvc.subscribe).toHaveBeenCalledWith('u1', ['1'], new Date().toISOString().slice(0, 7), expect.any(Function), expect.any(Function))
    expect($('card-list')!.textContent).toContain('600.00')
    expect($('card-list')!.textContent).toContain('500.00')
    await type('statement-month', '2026-11')
    expect(stmtSvc.subscribe).toHaveBeenLastCalledWith('u1', ['1'], '2026-11', expect.any(Function), expect.any(Function))
  })

  it('opens the installment plans for a card', async () => {
    mountView()
    ;(body().querySelector('[data-testid^="installments-"]') as HTMLElement).click()
    await flushPromises()
    expect(push).toHaveBeenCalledWith({ name: 'installment-plans', params: { cardId: expect.any(String) } })
  })

  it('creates a card from the dialog with cents and trimmed text', async () => {
    mountView([])
    await openCreate()
    await fillValid()
    $('save-card')!.click()
    await flushPromises()
    expect(svc.create).toHaveBeenCalledWith('u1', { name: 'Visa Gold', bank: 'BBVA', last4: '4242', closingDay: 15, dueDay: 5, creditLimit: 5000000 })
  })

  it('shows validation errors and saves nothing for invalid last4, days and limit', async () => {
    mountView([])
    await openCreate()
    await fillValid()
    await type('card-last4', '42a')
    await type('card-closing', '0')
    await type('card-due', '32')
    await type('card-limit', '-1')
    $('save-card')!.click()
    await flushPromises()
    expect(svc.create).not.toHaveBeenCalled()
    expect(body().textContent).toMatch(/exactly 4 digits/i)
    expect(body().textContent).toMatch(/1 to 31/i)
    expect(body().textContent).toMatch(/valid amount/i)
  })

  it('edits a card via update', async () => {
    mountView()
    $('edit-1')!.click()
    await flushPromises()
    await type('card-name', 'Renamed')
    $('save-card')!.click()
    await flushPromises()
    expect(svc.update).toHaveBeenCalledWith('u1', '1', expect.objectContaining({ name: 'Renamed', creditLimit: 5000000 }))
  })

  it('closes the dialog on save without waiting for the server', async () => {
    const w = mountView([])
    svc.create.mockImplementationOnce(() => new Promise(() => {}))
    await openCreate()
    await fillValid()
    $('save-card')!.click()
    await vi.waitFor(() => expect(w.findAllComponents(VDialog)[0]!.props('modelValue')).toBe(false))
  })

  it('shows a failed write outside the dialog', async () => {
    mountView([])
    svc.create.mockRejectedValueOnce(new Error('x'))
    await openCreate()
    await fillValid()
    $('save-card')!.click()
    await vi.waitFor(() => expect($('card-error')).toBeTruthy())
  })

  it('archives only after confirmation', async () => {
    mountView()
    $('delete-1')!.click()
    await flushPromises()
    expect(svc.archive).not.toHaveBeenCalled()
    $('confirm-delete')!.click()
    await flushPromises()
    expect(svc.archive).toHaveBeenCalledWith('u1', '1')
  })

  it('shows a store error', async () => {
    mountView()
    useCreditCardsStore().error = 'Could not load cards. Please try again.'
    await flushPromises()
    expect($('card-error')?.textContent).toContain('Could not load cards')
  })
})
