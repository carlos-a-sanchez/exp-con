import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DraftsView from './DraftsView.vue'
import { useDraftsStore } from '@/stores/drafts'
import type { DraftItem } from '@/services/expenseDraftService'

const push = vi.fn()
const route = vi.hoisted(() => ({ query: {} as Record<string, string> }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push }), useRoute: () => route }))

const draft = (id: string, over: Partial<DraftItem> = {}): DraftItem => ({
  id, status: 'DRAFT', source: 'AI', merchant: `Shop ${id}`, date: '2026-11-30', monthKey: '2026-11', receiptImageUrl: null,
  paymentMethod: null, creditCardId: null, totalAmount: 123456, items: [], createdAt: null, approvedAt: null, ...over,
})
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const $$ = (id: string) => [...document.body.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[]

function mountView(items: DraftItem[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useDraftsStore().items = items
  return mount({ template: '<v-app><DraftsView /></v-app>', components: { DraftsView } },
    { global: { plugins: [pinia] }, attachTo: document.body })
}

describe('DraftsView', () => {
  beforeEach(() => { document.body.innerHTML = ''; push.mockClear(); route.query = {} })

  it('lists drafts with merchant, date, total and source label', () => {
    mountView([draft('1'), draft('2', { source: 'MANUAL' })])
    const rows = $$('draft-row')
    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toContain('Shop 1')
    expect(rows[0].textContent).toContain('2026-11-30')
    expect(rows[0].textContent).toContain('1,234.56')
    expect(rows[0].textContent).toContain('AI')
    expect(rows[1].textContent).toContain('Manual')
  })

  it('shows a placeholder when a manual draft has no merchant yet', () => {
    mountView([draft('1', { source: 'MANUAL', merchant: '' })])
    expect($$('draft-row')[0].textContent).toContain('(No merchant)')
  })

  it('confirms an approval when arriving with ?approved=1', () => {
    route.query = { approved: '1' }
    mountView([])
    expect($('approved-notice')).not.toBeNull()
  })

  it('shows an empty state', () => {
    mountView([])
    expect($('drafts-empty')).not.toBeNull()
    expect($$('draft-row')).toHaveLength(0)
  })

  it('opens the review screen when a row is clicked', async () => {
    mountView([draft('abc')])
    $$('draft-row')[0].click()
    await flushPromises()
    expect(push).toHaveBeenCalledWith('/drafts/abc')
  })
})
