import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useInstallmentPaymentsStore, setInstallmentPaymentService } from './installmentPayments'
import { setInstallmentPlanService } from './installmentPlans'
import { useAuthStore } from '@/stores/auth'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import { ApprovalError } from '@/domain/approval'
import type { InstallmentPlanItem, InstallmentPlanService } from '@/services/installmentPlanService'
import type { InstallmentPaymentService } from '@/services/installmentPaymentService'

const plan = (o: Partial<InstallmentPlanItem> = {}): InstallmentPlanItem => ({
  id: 'p1', description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'inst', active: true, lastProcessedMonth: null, createdAt: null, ...o,
})
const card = (id: string, name: string) => ({ id, name, bank: 'B', last4: '1234', closingDay: 1, dueDay: 2, creditLimit: 1, active: true, createdAt: null })
const category = (id: string, name: string, isInstallment = false) =>
  ({ id, name, icon: 'mdi-tag', color: '#000', active: true, isInstallment, createdAt: null })
const raw = (o = {}) => ({ planId: 'p1', amount: '500.00', date: '2026-12-08', paymentMethod: 'CASH', ...o })

const emits: Record<string, (items: InstallmentPlanItem[]) => void> = {}
const unsubs: Record<string, ReturnType<typeof vi.fn>> = {}
const plansSvc = {
  subscribe: vi.fn((_u: string, cardId: string, onData: (i: InstallmentPlanItem[]) => void) => {
    emits[cardId] = onData
    return (unsubs[cardId] = vi.fn())
  }),
  create: vi.fn(), update: vi.fn(), archive: vi.fn(),
} as unknown as InstallmentPlanService
const paySvc = { pay: vi.fn(async () => 'e1') } satisfies InstallmentPaymentService

function setup() {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  setInstallmentPlanService(plansSvc)
  setInstallmentPaymentService(paySvc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [category('inst', 'Installments', true), category('food', 'Food')]
  useCreditCardsStore().items = [card('k1', 'Visa'), card('k2', 'Amex')]
  const s = useInstallmentPaymentsStore()
  s.start()
  emits.k1!([plan()])
  emits.k2!([plan({ id: 'p2', description: 'Phone', linkedCategoryId: 'food' }), plan({ id: 'p3', active: false })])
  return s
}

describe('installmentPayments store', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })

  it('lists active plans across cards with the card name', () => {
    const s = setup()
    expect(s.plans.map((p) => [p.id, p.cardName])).toEqual([['p2', 'Amex'], ['p1', 'Visa']])
  })

  it('stop closes every listener', () => {
    const s = setup()
    s.stop()
    expect(unsubs.k1).toHaveBeenCalled()
    expect(unsubs.k2).toHaveBeenCalled()
    expect(s.plans).toEqual([])
  })

  it('reports the eligibility of a plan', () => {
    const s = setup()
    expect(s.eligibility('p1')).toBe('OK')
    expect(s.eligibility('p2')).toBe('CATEGORY_NOT_FLAGGED')
    expect(s.eligibility(null)).toBe('OK')
    useCategoriesStore().items = [category('food', 'Food')]
    expect(s.eligibility('p1')).toBe('NO_INSTALLMENT_CATEGORY')
    expect(s.eligibility(null)).toBe('NO_INSTALLMENT_CATEGORY')
  })

  it('submits a valid payment with the plan card', async () => {
    const s = setup()
    expect(await s.submit(raw())).toBe(true)
    expect(paySvc.pay).toHaveBeenCalledWith('u1', { cardId: 'k1', planId: 'p1', amount: 50000, date: '2026-12-08', monthKey: '2026-12', paymentMethod: 'CASH' })
  })

  it('does not submit invalid input and exposes field errors', async () => {
    const s = setup()
    expect(await s.submit(raw({ amount: '0', paymentMethod: 'CREDIT_CARD' }))).toBe(false)
    expect(paySvc.pay).not.toHaveBeenCalled()
    expect(s.fieldErrors).toMatchObject({ amount: expect.any(String), paymentMethod: expect.any(String) })
  })

  it('blocks a plan whose category is not flagged', async () => {
    const s = setup()
    expect(await s.submit(raw({ planId: 'p2' }))).toBe(false)
    expect(paySvc.pay).not.toHaveBeenCalled()
    expect(s.error).toMatch(/Food/)
  })

  it('surfaces a transaction failure', async () => {
    const s = setup()
    paySvc.pay.mockRejectedValueOnce(new ApprovalError('BUDGET_MISSING', 'No budget exists for 2026-12; create it first.'))
    expect(await s.submit(raw())).toBe(false)
    expect(s.error).toContain('2026-12')
    paySvc.pay.mockRejectedValueOnce(new Error('boom'))
    expect(await s.submit(raw())).toBe(false)
    expect(s.error).toMatch(/try again/i)
  })

  it('clears errors on success', async () => {
    const s = setup()
    paySvc.pay.mockRejectedValueOnce(new Error('x'))
    await s.submit(raw())
    expect(await s.submit(raw())).toBe(true)
    expect(s.error).toBeNull()
  })
})
