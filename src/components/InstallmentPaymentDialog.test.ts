import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { VSelect, VTextField } from 'vuetify/components'
import InstallmentPaymentDialog from './InstallmentPaymentDialog.vue'
import { useInstallmentPaymentsStore, setInstallmentPaymentService } from '@/stores/installmentPayments'
import { setInstallmentPlanService } from '@/stores/installmentPlans'
import { useAuthStore } from '@/stores/auth'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import type { InstallmentPlanItem } from '@/services/installmentPlanService'

const plan = (o: Partial<InstallmentPlanItem> = {}): InstallmentPlanItem => ({
  id: 'p1', description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'inst', active: true, lastProcessedMonth: null, createdAt: null, ...o,
})
const category = (id: string, name: string, isInstallment = false) =>
  ({ id, name, icon: 'mdi-tag', color: '#000', active: true, isInstallment, createdAt: null })

const pay = vi.fn(async (_u: string, _r: unknown) => 'e1')
let emit: (items: InstallmentPlanItem[]) => void
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

async function mountDialog(opts: { plans?: InstallmentPlanItem[]; categories?: ReturnType<typeof category>[] } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setInstallmentPlanService({ subscribe: vi.fn((_u, _c, onData) => { emit = onData; return () => {} }), create: vi.fn(), update: vi.fn(), archive: vi.fn() } as never)
  setInstallmentPaymentService({ pay })
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = opts.categories ?? [category('inst', 'Installments', true), category('food', 'Food')]
  useCreditCardsStore().items = [{ id: 'k1', name: 'Visa', bank: 'B', last4: '1', closingDay: 1, dueDay: 2, creditLimit: 1, active: true, createdAt: null }]
  useInstallmentPaymentsStore().start()
  emit(opts.plans ?? [plan()])
  const w = mount({ template: '<v-app><InstallmentPaymentDialog :model-value="true" /></v-app>', components: { InstallmentPaymentDialog } },
    { global: { plugins: [pinia] }, attachTo: document.body })
  await flushPromises()
  return w
}
const select = (w: Awaited<ReturnType<typeof mountDialog>>, testId: string) =>
  w.findAllComponents(VSelect).find((c) => c.attributes('data-testid') === testId)!
const amount = (w: Awaited<ReturnType<typeof mountDialog>>) => w.findAllComponents(VTextField).find((c) => c.attributes('data-testid') === 'pay-amount')!

describe('InstallmentPaymentDialog', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('offers only Cash and Debit Card', async () => {
    const w = await mountDialog()
    expect((select(w, 'pay-method').props('items') as { value: string }[]).map((i) => i.value)).toEqual(['CASH', 'DEBIT_CARD'])
  })

  it('lists active plans with their card and defaults the amount to the installment due', async () => {
    const w = await mountDialog()
    const items = select(w, 'pay-plan').props('items') as { title: string; value: string }[]
    expect(items).toEqual([{ title: 'Laptop · Visa', value: 'p1' }])
    select(w, 'pay-plan').vm.$emit('update:modelValue', 'p1')
    await flushPromises()
    expect(amount(w).props('modelValue')).toBe('500.00')
  })

  it('defaults to the remainder on the final installment', async () => {
    const w = await mountDialog({ plans: [plan({ totalAmount: 100000, totalMonths: 3, monthlyAmount: 33333, remainingMonths: 1 })] })
    select(w, 'pay-plan').vm.$emit('update:modelValue', 'p1')
    await flushPromises()
    expect(amount(w).props('modelValue')).toBe('333.34')
  })

  it('says there are no active plans and cannot submit', async () => {
    await mountDialog({ plans: [] })
    expect($('pay-no-plans')).toBeTruthy()
    expect(($('pay-submit') as HTMLButtonElement).disabled).toBe(true)
  })

  it('blocks with guidance when no category is flagged', async () => {
    await mountDialog({ categories: [category('food', 'Food')] })
    expect($('pay-blocked')!.textContent).toMatch(/Categories/)
    expect(($('pay-submit') as HTMLButtonElement).disabled).toBe(true)
  })

  it('blocks and names the category when the plan category is not flagged', async () => {
    const w = await mountDialog({ plans: [plan({ linkedCategoryId: 'food' })] })
    expect($('pay-blocked')).toBeNull()
    select(w, 'pay-plan').vm.$emit('update:modelValue', 'p1')
    await flushPromises()
    expect($('pay-blocked')!.textContent).toContain('Food')
    expect(($('pay-submit') as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows no blocking message for an eligible plan and submits', async () => {
    const w = await mountDialog()
    select(w, 'pay-plan').vm.$emit('update:modelValue', 'p1')
    select(w, 'pay-method').vm.$emit('update:modelValue', 'CASH')
    await flushPromises()
    expect($('pay-blocked')).toBeNull()
    $('pay-submit')!.click()
    await flushPromises()
    expect(pay).toHaveBeenCalledWith('u1', expect.objectContaining({ cardId: 'k1', planId: 'p1', amount: 50000, paymentMethod: 'CASH' }))
    expect(w.findComponent(InstallmentPaymentDialog).emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('shows validation errors and does not pay', async () => {
    const w = await mountDialog()
    select(w, 'pay-plan').vm.$emit('update:modelValue', 'p1')
    await flushPromises()
    $('pay-submit')!.click()
    await flushPromises()
    expect(pay).not.toHaveBeenCalled()
    expect(document.body.textContent).toMatch(/Choose Cash or Debit Card/)
  })
})
