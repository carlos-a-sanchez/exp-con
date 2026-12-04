import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { VFileInput, VSkeletonLoader } from 'vuetify/components'
import ScanTicketView from './ScanTicketView.vue'
import { useReceiptsStore } from '@/stores/receipts'
import { useAuthStore } from '@/stores/auth'

const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))

function mountView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  const store = useReceiptsStore()
  const submit = vi.spyOn(store, 'submit').mockResolvedValue()
  const retry = vi.spyOn(store, 'retry').mockResolvedValue()
  const wrapper = mount({ template: '<v-app><ScanTicketView /></v-app>', components: { ScanTicketView } },
    { global: { plugins: [pinia] }, attachTo: document.body })
  return { wrapper, store, submit, retry }
}
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

describe('ScanTicketView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('idle: shows a camera-capable file input accepting images and PDF', () => {
    mountView()
    const input = $('receipt-input')!.querySelector('input')!
    expect(input.getAttribute('capture')).toBe('environment')
    expect(input.getAttribute('accept')).toContain('application/pdf')
    expect(input.disabled).toBe(false)
  })

  it('selecting a file submits it to the store', async () => {
    const { wrapper, submit } = mountView()
    const file = new File(['x'], 'r.png', { type: 'image/png' })
    wrapper.findComponent(VFileInput).vm.$emit('update:modelValue', file)
    await flushPromises()
    expect(submit).toHaveBeenCalledWith(file)
  })

  it('shows the validation message for an invalid file', async () => {
    const { store } = mountView()
    store.fileError = 'Please choose an image or PDF file.'
    await flushPromises()
    expect($('file-error')!.textContent).toContain('image or PDF')
  })

  it.each(['uploading', 'extracting'] as const)('%s: shows skeleton and disables input', async (status) => {
    const { wrapper, store } = mountView()
    store.status = status
    await flushPromises()
    expect(wrapper.findComponent(VSkeletonLoader).exists()).toBe(true)
    expect($('receipt-input')!.querySelector('input')!.disabled).toBe(true)
  })

  it('error: shows retry prompt and Try Again triggers retry', async () => {
    const { store, retry } = mountView()
    store.status = 'error'
    store.error = "We couldn't read this receipt. Try a clearer photo."
    await flushPromises()
    expect($('error-alert')!.textContent).toContain("couldn't read")
    $('try-again')!.click()
    expect(retry).toHaveBeenCalled()
  })

  it('success: shows merchant and formatted total and re-enables input', async () => {
    const { store } = mountView()
    store.status = 'success'
    store.result = { expenseId: 'r1', merchant: 'Walmart', totalAmount: 1999 }
    await flushPromises()
    const text = $('success-card')!.textContent!
    expect(text).toContain('Walmart')
    expect(text).toContain('19.99')
    expect($('receipt-input')!.querySelector('input')!.disabled).toBe(false)
  })

  it('success: offers a Review draft action that opens the new draft', async () => {
    const { store } = mountView()
    store.status = 'success'
    store.result = { expenseId: 'r1', merchant: 'Walmart', totalAmount: 1999 }
    await flushPromises()
    $('review-draft')!.click()
    expect(push).toHaveBeenCalledWith('/drafts/r1')
  })

  it('always offers a link to the drafts list', async () => {
    mountView()
    $('view-drafts')!.click()
    expect(push).toHaveBeenCalledWith('/drafts')
  })
})
