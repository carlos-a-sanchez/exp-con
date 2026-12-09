import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CreditCardBalances from './CreditCardBalances.vue'
import { useCreditCardsStore } from '@/stores/creditCards'
import { setCardStatementsService, useCardStatementsStore } from '@/stores/cardStatements'
import { useAuthStore } from '@/stores/auth'
import type { CardStatements } from '@/services/cardStatementsService'

const card = (id: string, name: string, active = true) =>
  ({ id, name, bank: 'BBVA', last4: '4242', closingDay: 1, dueDay: 2, creditLimit: 1000000, active, createdAt: null })
const stmt = (b: number, i = 0) => ({ previousRevolvingBalance: 0, currentRevolvingCharges: 0, totalInstallmentsDue: i, totalStatementBalance: b })
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

let emit: (s: CardStatements) => void
const svc = { subscribe: vi.fn((_u: string, _c: string[], _m: string, onData: (s: CardStatements) => void) => { emit = onData; return () => {} }) }

async function mountSection(cards = [card('b', 'Visa'), card('a', 'Amex'), card('x', 'Old', false)], month = '2026-12') {
  document.body.innerHTML = ''
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setCardStatementsService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCreditCardsStore().items = cards
  const w = mount({ template: '<v-app><CreditCardBalances :month="month" /></v-app>', components: { CreditCardBalances }, data: () => ({ month }) },
    { global: { plugins: [pinia], stubs: { RouterLink: { template: '<a><slot /></a>' } } }, attachTo: document.body })
  await flushPromises()
  return w
}

const expand = async () => {
  ;($('card-balances-toggle') as HTMLElement).click()
  await flushPromises()
}

describe('CreditCardBalances', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('loads statements for the active cards and month', async () => {
    await mountSection()
    expect(svc.subscribe).toHaveBeenCalledWith('u1', ['a', 'b'], '2026-12', expect.any(Function), expect.any(Function))
  })

  it('is collapsed by default, showing only the title and total', async () => {
    await mountSection()
    emit({ a: stmt(60000), b: stmt(10010) })
    await flushPromises()
    expect($('card-balances-toggle')!.textContent).toContain('Credit cards')
    expect($('balance-summary')!.textContent).toContain('700.10')
    expect($('balance-a')).toBeNull()
    expect($('card-balances-toggle')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('expands and collapses on click', async () => {
    await mountSection()
    await expand()
    expect($('balance-a')).toBeTruthy()
    expect($('card-balances-toggle')!.getAttribute('aria-expanded')).toBe('true')
    await expand()
    expect($('card-balances-toggle')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('lists active cards alphabetically with balance and installments, and an exact total', async () => {
    await mountSection()
    emit({ a: stmt(60000, 50000), b: stmt(10010) })
    await flushPromises()
    await expand()
    const text = $('card-balances')!.textContent!
    expect(text.indexOf('Amex')).toBeLessThan(text.indexOf('Visa'))
    expect(text).not.toContain('Old')
    expect($('balance-a')!.textContent).toContain('600.00')
    expect($('installments-a')!.textContent).toContain('500.00')
    expect($('balance-b')!.textContent).toContain('100.10')
    expect($('balance-total')!.textContent).toContain('700.10')
  })

  it('shows 0.00 for a card without a statement', async () => {
    await mountSection()
    emit({ a: null, b: null })
    await flushPromises()
    await expand()
    expect($('balance-a')!.textContent).toContain('0.00')
    expect($('balance-total')!.textContent).toContain('0.00')
  })

  it('shows an empty state without cards', async () => {
    await mountSection([])
    await expand()
    expect($('balances-empty')).toBeTruthy()
  })

  it('shows a load error', async () => {
    await mountSection()
    useCardStatementsStore().error = 'Could not load card balances. Please try again.'
    await flushPromises()
    await expand()
    expect($('balances-error')).toBeTruthy()
  })
})
