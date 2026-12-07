import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DraftsView from './DraftsView.vue'
import { setExpenseDraftService, useDraftsStore } from '@/stores/drafts'
import { useAuthStore } from '@/stores/auth'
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

const svc = {
  subscribeDrafts: vi.fn(() => () => {}), subscribeDraft: vi.fn(() => () => {}), save: vi.fn(async () => {}),
  createManual: vi.fn(async () => 'n1'), delete: vi.fn(async (_u: string, _i: string) => {}), getImageUrl: vi.fn(async () => ''),
}

function mountView(items: DraftItem[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  setExpenseDraftService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useDraftsStore().items = items
  return mount({ template: '<v-app><DraftsView /></v-app>', components: { DraftsView } },
    { global: { plugins: [pinia] }, attachTo: document.body })
}

describe('DraftsView', () => {
  beforeEach(() => { document.body.innerHTML = ''; push.mockClear(); svc.delete.mockClear(); route.query = {} })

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

  describe('delete', () => {
    const empty = (id: string) => draft(id, { merchant: '', totalAmount: 0, items: [] })
    const full = (id: string) => draft(id, { items: [{ itemId: 'a', description: 'x', quantity: 1, unitAmount: 1, amount: 1, categoryId: null, aiConfidence: 0 }] })

    it('confirms before deleting a row, without navigating', async () => {
      mountView([draft('abc')])
      $$('delete-row')[0].click()
      await flushPromises()
      expect(push).not.toHaveBeenCalled()
      expect($('confirm-delete-dialog')!.textContent).toContain('Shop abc')
      expect(svc.delete).not.toHaveBeenCalled()
      $('confirm-delete-confirm')!.click()
      await flushPromises()
      expect(svc.delete).toHaveBeenCalledWith('u1', 'abc')
    })

    it('cancel keeps the draft', async () => {
      mountView([draft('abc')])
      $$('delete-row')[0].click()
      await flushPromises()
      $('confirm-delete-cancel')!.click()
      await flushPromises()
      expect(svc.delete).not.toHaveBeenCalled()
    })

    it('shows the deleted notice on ?deleted=1', () => {
      route.query = { deleted: '1' }
      mountView([])
      expect($('deleted-notice')!.textContent).toContain('Draft deleted.')
    })

    it('shows an error when deletion fails', async () => {
      svc.delete.mockRejectedValueOnce(new Error('x'))
      mountView([draft('abc')])
      $$('delete-row')[0].click()
      await flushPromises()
      $('confirm-delete-confirm')!.click()
      await flushPromises()
      expect($('delete-error')!.textContent).toMatch(/could not delete/i)
    })

    it('deletes only empty drafts after confirmation', async () => {
      mountView([empty('e1'), empty('e2'), empty('e3'), full('f1')])
      $('delete-empty')!.click()
      await flushPromises()
      $('confirm-delete-confirm')!.click()
      await flushPromises()
      expect(svc.delete.mock.calls.map((c) => c[1]).sort()).toEqual(['e1', 'e2', 'e3'])
    })

    it('bulk cancel deletes nothing', async () => {
      mountView([empty('e1')])
      $('delete-empty')!.click()
      await flushPromises()
      $('confirm-delete-cancel')!.click()
      await flushPromises()
      expect(svc.delete).not.toHaveBeenCalled()
    })

    it('disables the bulk action when no draft is empty', () => {
      mountView([full('f1')])
      expect(($('delete-empty') as HTMLButtonElement).disabled).toBe(true)
    })
  })
})
