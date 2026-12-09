import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { reactive } from 'vue'
import InstallmentPlansView from './InstallmentPlansView.vue'
import CategorySelector from '@/components/CategorySelector.vue'
import { setInstallmentPlanService, setInstallmentProcessingService } from '@/stores/installmentPlans'
import { useAuthStore } from '@/stores/auth'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import type { InstallmentPlanItem, InstallmentPlanService, InstallmentProcessingService } from '@/services/installmentPlanService'

const display = reactive({ mdAndUp: true })
vi.mock('vuetify', async (orig) => ({ ...(await orig<typeof import('vuetify')>()), useDisplay: () => display }))

const plan = (o: Partial<InstallmentPlanItem> = {}): InstallmentPlanItem => ({
  id: 'p1', description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'elec', active: true, lastProcessedMonth: null, createdAt: null, ...o,
})
const svc = {
  subscribe: vi.fn(),
  create: vi.fn(async () => 'n'),
  update: vi.fn(async () => {}),
  archive: vi.fn(async () => {}),
} satisfies InstallmentPlanService
const proc = { process: vi.fn(async () => {}) } satisfies InstallmentProcessingService

const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const type = async (id: string, value: string) => {
  const input = document.body.querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function mountView(items: InstallmentPlanItem[] = [], opts: { md?: boolean; cardId?: string; catActive?: boolean } = {}) {
  display.mdAndUp = opts.md ?? true
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  svc.subscribe.mockImplementation((_u: string, _c: string, cb: (i: InstallmentPlanItem[]) => void) => { cb(items); return () => {} })
  setInstallmentPlanService(svc)
  setInstallmentProcessingService(proc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [{ id: 'elec', name: 'Electronics', icon: 'mdi-tag', color: '#00f', active: opts.catActive ?? true, createdAt: null }]
  useCreditCardsStore().items = [{ id: 'k1', name: 'Visa', bank: 'BBVA', last4: '4242', closingDay: 1, dueDay: 2, creditLimit: 1, active: true, createdAt: null }]
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/cards', name: 'cards', component: { template: '<div />' } },
      { path: '/cards/:cardId/installments', name: 'installment-plans', component: InstallmentPlansView },
    ],
  })
  await router.push(`/cards/${opts.cardId ?? 'k1'}/installments`)
  const w = mount({ template: '<v-app><router-view /></v-app>' }, { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return w
}

describe('InstallmentPlansView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('shows an empty state with an add action', async () => {
    await mountView([])
    expect($('empty-state')).not.toBeNull()
    expect($('add-plan')).not.toBeNull()
  })

  it.each([[true], [false]])('lists the plan with category, monthly, remaining and total (md=%s)', async (md) => {
    await mountView([plan()], { md })
    const text = $('plan-list')!.textContent!
    for (const t of ['Laptop', 'Electronics', '500.00', '12', '6,000.00']) expect(text).toContain(t)
  })

  it('offers only installment categories in the plan form and hints when there are none', async () => {
    const w = await mountView([])
    useCategoriesStore().items = [
      { id: 'elec', name: 'Electronics', icon: 'mdi-tag', color: '#000', active: true, isInstallment: true, createdAt: null },
      { id: 'food', name: 'Food', icon: 'mdi-tag', color: '#000', active: true, createdAt: null },
    ]
    $('add-plan')!.click()
    await flushPromises()
    expect(w.findComponent(CategorySelector).props('installmentOnly')).toBe(true)
    expect($('plan-no-installment-category')).toBeNull()
    useCategoriesStore().items = [{ id: 'food', name: 'Food', icon: 'mdi-tag', color: '#000', active: true, createdAt: null }]
    await flushPromises()
    expect($('plan-no-installment-category')!.textContent).toMatch(/Categories/)
  })

  it('flags an inactive linked category', async () => {
    await mountView([plan()], { catActive: false })
    expect($('inactive-p1')).not.toBeNull()
  })

  it('processes the current month and subscribes for the card', async () => {
    await mountView([])
    expect(svc.subscribe).toHaveBeenCalledWith('u1', 'k1', expect.any(Function), expect.any(Function))
    expect(proc.process).toHaveBeenCalledWith('u1', 'k1', new Date().toISOString().slice(0, 7))
  })

  it('shows a processing error and still renders the list', async () => {
    proc.process.mockRejectedValueOnce(new Error('x'))
    await mountView([plan()])
    expect($('process-error')).not.toBeNull()
    expect($('plan-list')).not.toBeNull()
  })

  it('creates a plan in cents', async () => {
    const w = await mountView([])
    $('add-plan')!.click(); await flushPromises()
    await type('plan-description', '  Laptop ')
    await type('plan-total', '6000.00')
    await type('plan-months', '12')
    w.findComponent(CategorySelector).vm.$emit('update:modelValue', 'elec')
    await flushPromises()
    $('save-plan')!.click(); await flushPromises()
    expect(svc.create).toHaveBeenCalledWith('u1', 'k1', expect.objectContaining({ description: 'Laptop', totalAmount: 600000, monthlyAmount: 50000, remainingMonths: 12 }))
  })

  it('shows validation messages and saves nothing', async () => {
    await mountView([])
    $('add-plan')!.click(); await flushPromises()
    await type('plan-total', '0')
    await type('plan-months', '1')
    $('save-plan')!.click(); await flushPromises()
    expect(svc.create).not.toHaveBeenCalled()
    const t = document.body.textContent!
    expect(t).toMatch(/Description is required/)
    expect(t).toMatch(/positive amount/)
    expect(t).toMatch(/2 to 60/)
    expect($('plan-category-error')).not.toBeNull()
  })

  it('locks amount and months after processing', async () => {
    await mountView([plan({ lastProcessedMonth: '2026-12', remainingMonths: 11 })])
    $('edit-p1')!.click(); await flushPromises()
    expect(($('plan-total')!.querySelector('input') as HTMLInputElement).disabled).toBe(true)
    expect(($('plan-months')!.querySelector('input') as HTMLInputElement).disabled).toBe(true)
    await type('plan-description', 'Renamed')
    $('save-plan')!.click(); await flushPromises()
    expect(svc.update).toHaveBeenCalledWith('u1', 'k1', 'p1', { description: 'Renamed', linkedCategoryId: 'elec' })
  })

  it('archives only after confirmation', async () => {
    await mountView([plan()])
    $('delete-p1')!.click(); await flushPromises()
    expect(svc.archive).not.toHaveBeenCalled()
    $('confirm-delete-confirm')!.click(); await flushPromises()
    expect(svc.archive).toHaveBeenCalledWith('u1', 'k1', 'p1')
  })

  it('shows not-found for an unknown card and writes nothing', async () => {
    await mountView([], { cardId: 'nope' })
    expect($('card-not-found')).not.toBeNull()
    expect($('back-to-cards')).not.toBeNull()
    expect(svc.create).not.toHaveBeenCalled()
  })
})
