import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { validateTemplateName, validateTemplateRows } from '@/domain/budgetTemplate'
import type { BudgetTemplateInput, BudgetTemplateItem, BudgetTemplateService } from '@/services/budgetTemplateService'

let service: BudgetTemplateService | null = null
export const setBudgetTemplateService = (s: BudgetTemplateService) => { service = s }
const svc = (): BudgetTemplateService => {
  if (!service) throw new Error('BudgetTemplateService not configured')
  return service
}

export const useBudgetTemplatesStore = defineStore('budgetTemplates', () => {
  const auth = useAuthStore()
  const items = ref<BudgetTemplateItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  let unsubscribe: (() => void) | null = null

  const sorted = computed(() => [...items.value].sort((a, b) => a.name.localeCompare(b.name)))

  function start() {
    if (unsubscribe || !auth.uid) return
    loading.value = true
    error.value = null
    unsubscribe = svc().subscribe(
      auth.uid,
      (data) => { items.value = data; loading.value = false },
      (e) => {
        if (import.meta.env.DEV) console.error('[budgetTemplates]', e)
        items.value = []
        loading.value = false
        error.value = 'Could not load templates. Please try again.'
      },
    )
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    items.value = []
    loading.value = false
    error.value = null
  }

  function init() {
    return watch(() => auth.uid, (uid) => { stop(); if (uid) start() }, { immediate: true })
  }

  async function run(action: (uid: string) => Promise<unknown>): Promise<boolean> {
    error.value = null
    try {
      if (!auth.uid) throw new Error('Not authenticated')
      await action(auth.uid)
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.error('[budgetTemplates]', e)
      error.value = 'Something went wrong. Please try again.'
      return false
    }
  }

  function validate(input: BudgetTemplateInput, ignoreId?: string): string | null {
    const msg = validateTemplateName(input.name, items.value, ignoreId) ?? validateTemplateRows(input.categories)
    error.value = msg
    return msg
  }

  const clean = (input: BudgetTemplateInput): BudgetTemplateInput => ({
    name: input.name.trim(),
    categories: input.categories.map(({ categoryId, defaultAmount }) => ({ categoryId, defaultAmount })),
  })

  return {
    items, loading, error, sorted, start, stop, init, validate,
    create(input: BudgetTemplateInput) {
      if (validate(input)) return Promise.resolve(false)
      return run((uid) => svc().create(uid, clean(input)))
    },
    update(id: string, input: BudgetTemplateInput) {
      if (validate(input, id)) return Promise.resolve(false)
      return run((uid) => svc().update(uid, id, clean(input)))
    },
    remove: (id: string) => run((uid) => svc().remove(uid, id)),
  }
})
