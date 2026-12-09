import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { VDialog } from 'vuetify/components'
import CategoriesView from './CategoriesView.vue'
import { useCategoriesStore, setCategoryService } from '@/stores/categories'
import { useAuthStore } from '@/stores/auth'
import type { CategoryService } from '@/services/categoryService'

const item = (id: string, name: string, active = true, isInstallment?: boolean) =>
  ({ id, name, icon: 'mdi-tag', color: '#2196F3', active, createdAt: null, ...(isInstallment === undefined ? {} : { isInstallment }) })

const svc = {
  subscribe: vi.fn(() => () => {}),
  create: vi.fn(async () => 'n'),
  update: vi.fn(async () => {}),
  deactivate: vi.fn(async () => {}),
} satisfies CategoryService

const body = () => document.body
const $ = (id: string) => body().querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const type = async (id: string, value: string) => {
  const input = body().querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

function mountView(items = [item('1', 'Food'), item('2', 'Old', false)]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  setCategoryService(svc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  useCategoriesStore().items = items
  return mount({ template: '<v-app><CategoriesView /></v-app>', components: { CategoriesView } },
    { global: { plugins: [pinia] }, attachTo: body() })
}

describe('CategoriesView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('lists active categories only', () => {
    mountView()
    expect($('category-list')?.textContent).toContain('Food')
    expect($('category-list')?.textContent).not.toContain('Old')
  })

  it('shows an empty state with a create action', () => {
    mountView([])
    expect($('empty-state')).toBeTruthy()
    expect($('add-category')).toBeTruthy()
  })

  it('creates a category from the dialog', async () => {
    mountView([])
    $('add-category')!.click()
    await flushPromises()
    await type('category-name', '  Rent ')
    $('save-category')!.click()
    await flushPromises()
    expect(svc.create).toHaveBeenCalledWith('u1', expect.objectContaining({ name: 'Rent' }))
  })

  it('closes the dialog on save without waiting for the server', async () => {
    const w = mountView([])
    svc.create.mockImplementationOnce(() => new Promise(() => {}))
    $('add-category')!.click()
    await flushPromises()
    await type('category-name', 'Rent')
    $('save-category')!.click()
    await vi.waitFor(() => expect(w.findAllComponents(VDialog)[0]!.props('modelValue')).toBe(false))
  })

  it('shows a failed save outside the dialog', async () => {
    mountView([])
    svc.create.mockRejectedValueOnce(new Error('x'))
    $('add-category')!.click()
    await flushPromises()
    await type('category-name', 'Rent')
    $('save-category')!.click()
    await vi.waitFor(() => expect($('category-error')).toBeTruthy())
  })

  it('blocks save and shows a validation message for duplicates', async () => {
    mountView()
    $('add-category')!.click()
    await flushPromises()
    await type('category-name', 'food')
    $('save-category')!.click()
    await flushPromises()
    expect(svc.create).not.toHaveBeenCalled()
    expect(body().textContent).toMatch(/already exists/i)
  })

  it('edits name', async () => {
    mountView()
    $('edit-1')!.click()
    await flushPromises()
    await type('category-name', 'Dining')
    $('save-category')!.click()
    await flushPromises()
    expect(svc.update).toHaveBeenCalledWith('u1', '1', expect.objectContaining({ name: 'Dining' }))
  })

  it('deactivates only after confirmation', async () => {
    mountView()
    $('delete-1')!.click()
    await flushPromises()
    expect(svc.deactivate).not.toHaveBeenCalled()
    $('confirm-delete')!.click()
    await flushPromises()
    expect(svc.deactivate).toHaveBeenCalledWith('u1', '1')
  })

  it('closes the delete confirmation on Delete without waiting for the server', async () => {
    const w = mountView()
    svc.deactivate.mockImplementationOnce(() => new Promise(() => {}))
    $('delete-1')!.click()
    await flushPromises()
    $('confirm-delete')!.click()
    await vi.waitFor(() => expect(w.findAllComponents(VDialog)[1]!.props('modelValue')).toBe(false))
    expect(svc.deactivate).toHaveBeenCalledWith('u1', '1')
  })

  it('shows the chosen color name below the swatches', async () => {
    mountView()
    $('add-category')!.click()
    await flushPromises()
    expect($('color-name')?.textContent).toBe('Blue')
    $('color-Teal')!.click()
    await flushPromises()
    expect($('color-name')?.textContent).toBe('Teal')
    expect($('color-picker')?.textContent).not.toContain('Teal')
  })

  it('creates a category with isInstallment off by default', async () => {
    mountView([])
    $('add-category')!.click()
    await flushPromises()
    await type('category-name', 'Rent')
    $('save-category')!.click()
    await flushPromises()
    expect(svc.create).toHaveBeenCalledWith('u1', expect.objectContaining({ isInstallment: false }))
  })

  it('persists the Installment category switch and shows a chip', async () => {
    mountView([])
    $('add-category')!.click()
    await flushPromises()
    await type('category-name', 'Installments')
    ;(body().querySelector('[data-testid="category-installment"] input') as HTMLInputElement).click()
    await flushPromises()
    $('save-category')!.click()
    await flushPromises()
    expect(svc.create).toHaveBeenCalledWith('u1', expect.objectContaining({ name: 'Installments', isInstallment: true }))
  })

  it('shows an Installment chip only on flagged categories and unflags on edit', async () => {
    mountView([item('1', 'Food'), item('2', 'Cards', true, true)])
    expect($('installment-chip-2')).toBeTruthy()
    expect($('installment-chip-1')).toBeNull()
    $('edit-2')!.click()
    await flushPromises()
    ;(body().querySelector('[data-testid="category-installment"] input') as HTMLInputElement).click()
    await flushPromises()
    $('save-category')!.click()
    await flushPromises()
    expect(svc.update).toHaveBeenCalledWith('u1', '2', expect.objectContaining({ isInstallment: false }))
  })

  it('shows a store error', async () => {
    mountView()
    useCategoriesStore().error = 'Could not load categories. Please try again.'
    await flushPromises()
    expect($('category-error')?.textContent).toContain('Could not load')
  })
})
