import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CategoriesView from './CategoriesView.vue'
import { useCategoriesStore, setCategoryService } from '@/stores/categories'
import { useAuthStore } from '@/stores/auth'
import type { CategoryService } from '@/services/categoryService'

const item = (id: string, name: string, active = true) =>
  ({ id, name, icon: 'mdi-tag', color: '#2196F3', active, createdAt: null })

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

  it('shows a store error', async () => {
    mountView()
    useCategoriesStore().error = 'Could not load categories. Please try again.'
    await flushPromises()
    expect($('category-error')?.textContent).toContain('Could not load')
  })
})
