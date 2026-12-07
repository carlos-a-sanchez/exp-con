import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ConfirmDeleteDialog from './ConfirmDeleteDialog.vue'

const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

async function mountDialog(props: Record<string, unknown> = {}) {
  const w = mount({ template: '<v-app><ConfirmDeleteDialog v-bind="props" /></v-app>', components: { ConfirmDeleteDialog }, data: () => ({ props }) },
    { attachTo: document.body })
  await flushPromises()
  return w
}

describe('ConfirmDeleteDialog', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('shows the title and text when open', async () => {
    await mountDialog({ modelValue: true, title: 'Delete draft?', text: 'Walmart - 125.50' })
    expect($('confirm-delete-dialog')!.textContent).toContain('Delete draft?')
    expect($('confirm-delete-dialog')!.textContent).toContain('Walmart - 125.50')
  })

  it('renders nothing when closed', async () => {
    await mountDialog({ modelValue: false, title: 't', text: 'x' })
    expect($('confirm-delete-dialog')).toBeNull()
  })

  it('emits confirm only from the confirm button', async () => {
    const w = await mountDialog({ modelValue: true, title: 't', text: 'x' })
    const dlg = w.findComponent(ConfirmDeleteDialog)
    $('confirm-delete-cancel')!.click()
    await flushPromises()
    expect(dlg.emitted('confirm')).toBeUndefined()
    expect(dlg.emitted('update:modelValue')?.[0]).toEqual([false])
    $('confirm-delete-confirm')!.click()
    await flushPromises()
    expect(dlg.emitted('confirm')).toHaveLength(1)
  })
})
