import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { VDialog } from 'vuetify/components'
import TemplatesView from './TemplatesView.vue'
import CategorySelector from '@/components/CategorySelector.vue'
import { useBudgetTemplatesStore, setBudgetTemplateService } from '@/stores/budgetTemplates'
import { useCategoriesStore } from '@/stores/categories'
import { useAuthStore } from '@/stores/auth'
import type { BudgetTemplateItem, BudgetTemplateService } from '@/services/budgetTemplateService'

const cat = (id: string, name: string, active = true) =>
  ({ id, name, icon: 'mdi-tag', color: '#2196F3', active, createdAt: null })
const tpl = (id: string, name: string, categories = [{ categoryId: 'rent', defaultAmount: 150000 }]): BudgetTemplateItem =>
  ({ id, name, categories })

const svc = {
  subscribe: vi.fn(() => () => {}),
  create: vi.fn(async () => 'n'),
  update: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
} satisfies BudgetTemplateService

const body = () => document.body
const $ = (id: string) => body().querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const type = async (id: string, value: string) => {
  const input = body().querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
const click = async (id: string) => { $(id)!.click(); await flushPromises() }

function mountView(templates: BudgetTemplateItem[] = [tpl('t1', 'Standard')]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setBudgetTemplateService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = [cat('rent', 'Rent'), cat('food', 'Groceries'), cat('gym', 'Gym', false)]
  useBudgetTemplatesStore().items = templates
  const w = mount({ template: '<v-app><TemplatesView /></v-app>', components: { TemplatesView } },
    { global: { plugins: [pinia] }, attachTo: body() })
  return w
}

async function addRow(w: ReturnType<typeof mountView>, categoryId: string) {
  await click('add-row')
  const selectors = w.findAllComponents(CategorySelector)
  selectors[selectors.length - 1]!.vm.$emit('update:modelValue', categoryId)
  await flushPromises()
}

describe('TemplatesView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('shows an empty state with a create action', () => {
    mountView([])
    expect($('empty-state')).toBeTruthy()
    expect($('add-template')).toBeTruthy()
  })

  it('lists templates with name, category count and total', () => {
    mountView([tpl('t1', 'Standard', [{ categoryId: 'rent', defaultAmount: 450050 }, { categoryId: 'food', defaultAmount: 10 }])])
    const text = $('template-t1')!.textContent!
    expect(text).toContain('Standard')
    expect(text).toContain('2 categories')
    expect(text).toContain('4,500.60')
  })

  it('creates a template with category references and cent amounts', async () => {
    const w = mountView([])
    await click('add-template')
    await type('template-name', '  Standard month ')
    await addRow(w, 'rent')
    await type('amount-rent', '1250.50')
    await click('save-template')
    expect(svc.create).toHaveBeenCalledWith('u1', { name: 'Standard month', categories: [{ categoryId: 'rent', defaultAmount: 125050 }] })
  })

  it('shows a running total in exact cents', async () => {
    const w = mountView([])
    await click('add-template')
    await addRow(w, 'rent')
    await addRow(w, 'food')
    await type('amount-rent', '0.10')
    await type('amount-food', '0.20')
    expect($('form-total')!.textContent).toContain('0.30')
  })

  it('blocks save for invalid name, no rows, and bad amounts', async () => {
    const w = mountView([tpl('t2', 'Taken')])
    await click('add-template')
    await click('save-template')
    expect(body().textContent).toMatch(/name is required/i)
    await type('template-name', 'taken')
    await click('save-template')
    expect(body().textContent).toMatch(/already exists/i)
    await type('template-name', 'New')
    await click('save-template')
    expect(body().textContent).toMatch(/at least one/i)
    await addRow(w, 'rent')
    await type('amount-rent', '1.234')
    await click('save-template')
    expect($('row-rent')!.textContent).toMatch(/amount/i)
    expect(svc.create).not.toHaveBeenCalled()
  })

  it('does not offer a category already in the form', async () => {
    const w = mountView([])
    await click('add-template')
    await addRow(w, 'rent')
    await click('add-row')
    const last = w.findAllComponents(CategorySelector).at(-1)!
    expect(last.props('exclude')).toEqual(['rent'])
  })

  it('removes a row before saving', async () => {
    const w = mountView([])
    await click('add-template')
    await type('template-name', 'T')
    await addRow(w, 'rent')
    await addRow(w, 'food')
    await click('remove-food')
    await type('amount-rent', '1')
    await click('save-template')
    expect(svc.create).toHaveBeenCalledWith('u1', { name: 'T', categories: [{ categoryId: 'rent', defaultAmount: 100 }] })
  })

  it('edits amounts and keeps the same template id', async () => {
    mountView([tpl('t1', 'Standard', [{ categoryId: 'rent', defaultAmount: 1500000 }])])
    await click('edit-t1')
    expect((body().querySelector('[data-testid="amount-rent"] input') as HTMLInputElement).value).toBe('15000.00')
    await type('amount-rent', '16000.00')
    await click('save-template')
    expect(svc.update).toHaveBeenCalledWith('u1', 't1', { name: 'Standard', categories: [{ categoryId: 'rent', defaultAmount: 1600000 }] })
  })

  it('cancel writes nothing', async () => {
    mountView()
    await click('edit-t1')
    await type('amount-rent', '1')
    await click('cancel-template')
    expect(svc.update).not.toHaveBeenCalled()
    expect(svc.create).not.toHaveBeenCalled()
  })

  it('deletes only after confirmation', async () => {
    mountView()
    await click('delete-t1')
    await click('cancel-delete')
    expect(svc.remove).not.toHaveBeenCalled()
    await click('delete-t1')
    await click('confirm-delete')
    expect(svc.remove).toHaveBeenCalledWith('u1', 't1')
  })

  it('closes the form on valid save without waiting for the server', async () => {
    const w = mountView()
    svc.update.mockImplementationOnce(() => new Promise(() => {}))
    await click('edit-t1')
    await click('save-template')
    await vi.waitFor(() => expect(w.findAllComponents(VDialog)[0]!.props('modelValue')).toBe(false))
  })

  it('shows a failed write outside the form', async () => {
    mountView()
    svc.update.mockRejectedValueOnce(new Error('x'))
    await click('edit-t1')
    await click('save-template')
    await vi.waitFor(() => expect($('template-error')).toBeTruthy())
  })

  it('shows a store error', async () => {
    mountView()
    useBudgetTemplatesStore().error = 'Could not load templates. Please try again.'
    await flushPromises()
    expect($('template-error')?.textContent).toContain('Could not load')
  })

  describe('category display', () => {
    it('flags inactive categories, keeps them on save, allows editing and removing', async () => {
      mountView([tpl('t1', 'S', [{ categoryId: 'gym', defaultAmount: 500 }, { categoryId: 'rent', defaultAmount: 100 }])])
      await click('edit-t1')
      expect($('row-gym')!.textContent).toContain('Gym')
      expect($('inactive-gym')!.textContent).toContain('Inactive')
      expect($('inactive-rent')).toBeNull()
      await type('amount-gym', '6')
      await click('save-template')
      expect(svc.update).toHaveBeenCalledWith('u1', 't1', { name: 'S', categories: [{ categoryId: 'gym', defaultAmount: 600 }, { categoryId: 'rent', defaultAmount: 100 }] })
    })

    it('removes an inactive row', async () => {
      mountView([tpl('t1', 'S', [{ categoryId: 'gym', defaultAmount: 500 }, { categoryId: 'rent', defaultAmount: 100 }])])
      await click('edit-t1')
      await click('remove-gym')
      await click('save-template')
      expect(svc.update).toHaveBeenCalledWith('u1', 't1', { name: 'S', categories: [{ categoryId: 'rent', defaultAmount: 100 }] })
    })

    it('never offers inactive categories for new rows', async () => {
      const w = mountView([])
      await click('add-template')
      await click('add-row')
      expect(w.findComponent(CategorySelector).exists()).toBe(true)
      expect(useCategoriesStore().active.map((c) => c.id)).not.toContain('gym')
    })

    it('shows Unknown category for unresolved references', async () => {
      mountView([tpl('t1', 'S', [{ categoryId: 'ghost', defaultAmount: 1 }])])
      await click('edit-t1')
      expect($('row-ghost')!.textContent).toContain('Unknown category')
    })

    it('shows renamed categories without changing the template', async () => {
      mountView([tpl('t1', 'S')])
      useCategoriesStore().items = [cat('rent', 'Housing')]
      await click('edit-t1')
      expect($('row-rent')!.textContent).toContain('Housing')
    })
  })
})
