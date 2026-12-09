import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { VAutocomplete } from 'vuetify/components'
import CategorySelector from './CategorySelector.vue'
import { useCategoriesStore } from '@/stores/categories'

const item = (id: string, name: string, active = true, isInstallment = false) =>
  ({ id, name, icon: 'mdi-tag', color: '#2196F3', active, isInstallment, createdAt: null })

function mountSelector(modelValue: string | null = null, exclude?: string[], regularOnly = false, installmentOnly = false) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useCategoriesStore().items = [item('1', 'Food'), item('2', 'Rent'), item('3', 'Old', false), item('4', 'Cards', true, true)]
  return mount({ template: '<v-app><CategorySelector :model-value="v" :exclude="ex" :regular-only="ro" :installment-only="io" /></v-app>', components: { CategorySelector }, data: () => ({ v: modelValue, ex: exclude, ro: regularOnly, io: installmentOnly }) },
    { global: { plugins: [pinia] } })
}

describe('CategorySelector', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('offers active categories only', () => {
    const w = mountSelector()
    const items = w.findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).toEqual(['4', '1', '2'])
  })

  it('emits the selected categoryId', () => {
    const w = mountSelector()
    w.findComponent(VAutocomplete).vm.$emit('update:modelValue', '2')
    const sel = w.findComponent(CategorySelector)
    expect(sel.emitted('update:modelValue')?.[0]).toEqual(['2'])
  })

  it('still displays a deactivated current value but does not offer it', () => {
    const w = mountSelector('3')
    expect(w.text()).toContain('Old')
    const items = w.findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).not.toContain('3')
  })

  it('does not offer excluded categories', () => {
    const w = mountSelector(null, ['1'])
    const items = w.findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).toEqual(['4', '2'])
  })

  it('hides installment categories when regularOnly is set', () => {
    const w = mountSelector(null, undefined, true)
    const items = w.findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).toEqual(['1', '2'])
  })

  it('offers only installment categories when installmentOnly is set', () => {
    const w = mountSelector(null, undefined, false, true)
    const items = w.findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).toEqual(['4'])
  })

  it('still displays an installment category that is the current value', () => {
    const w = mountSelector('4', undefined, true)
    expect(w.text()).toContain('Cards')
    const items = w.findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).not.toContain('4')
  })
})
