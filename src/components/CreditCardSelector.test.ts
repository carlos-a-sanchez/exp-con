import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { VAutocomplete } from 'vuetify/components'
import CreditCardSelector from './CreditCardSelector.vue'
import { useCreditCardsStore } from '@/stores/creditCards'

const card = (id: string, name: string, bank = 'BBVA', last4 = '4242', active = true) =>
  ({ id, name, bank, last4, closingDay: 15, dueDay: 5, creditLimit: 100, active, createdAt: null })

function mountSelector(modelValue: string | null = null) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useCreditCardsStore().items = [card('1', 'Visa'), card('2', 'Amex', 'Citi', '9999'), card('3', 'Old', 'X', '0000', false)]
  return mount({ template: '<v-app><CreditCardSelector :model-value="v" /></v-app>', components: { CreditCardSelector }, data: () => ({ v: modelValue }) },
    { global: { plugins: [pinia] } })
}

describe('CreditCardSelector', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('offers active cards only', () => {
    const items = mountSelector().findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).toEqual(['2', '1'])
  })

  it('emits the selected cardId', () => {
    const w = mountSelector()
    w.findComponent(VAutocomplete).vm.$emit('update:modelValue', '2')
    expect(w.findComponent(CreditCardSelector).emitted('update:modelValue')?.[0]).toEqual(['2'])
  })

  it('searches by name, bank and last4', () => {
    const w = mountSelector()
    const a = w.findComponent(VAutocomplete)
    const filter = a.props('customFilter') as (v: unknown, q: string, item: { raw: unknown }) => boolean
    const amex = { raw: card('2', 'Amex', 'Citi', '9999') }
    expect(filter('', 'ame', amex)).toBe(true)
    expect(filter('', 'citi', amex)).toBe(true)
    expect(filter('', '9999', amex)).toBe(true)
    expect(filter('', 'visa', amex)).toBe(false)
  })

  it('still displays an archived current value but does not offer it', () => {
    const w = mountSelector('3')
    expect(w.text()).toContain('Old')
    expect(w.text()).toContain('0000')
    const items = w.findComponent(VAutocomplete).props('items') as { id: string }[]
    expect(items.map((i) => i.id)).not.toContain('3')
  })
})
