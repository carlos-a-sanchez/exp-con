import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import type { MonthlyBudgetCategory } from '@shared/types'
import { useAuthStore } from '@/stores/auth'
import { isValidMonthKey, validateAllocation } from '@/domain/monthlyBudget'
import {
  CategoryAlreadyInMonthError, CategoryHasSpendingError, MonthExistsError, MonthHasSpendingError, SourceMonthNotFoundError,
  type MonthlyBudgetItem, type MonthlyBudgetService, type MonthSource,
} from '@/services/monthlyBudgetService'

let service: MonthlyBudgetService | null = null
export const setMonthlyBudgetService = (s: MonthlyBudgetService) => { service = s }
const svc = (): MonthlyBudgetService => {
  if (!service) throw new Error('MonthlyBudgetService not configured')
  return service
}

const MESSAGES: [new (...a: never[]) => Error, string][] = [
  [MonthExistsError, 'This month already exists.'],
  [SourceMonthNotFoundError, 'The source month to clone was not found.'],
  [CategoryAlreadyInMonthError, 'This category is already in the month.'],
  [CategoryHasSpendingError, 'A category with spending or installments cannot be removed.'],
  [MonthHasSpendingError, 'A month with spending cannot be deleted.'],
]

export const useMonthlyBudgetsStore = defineStore('monthlyBudgets', () => {
  const auth = useAuthStore()
  const items = ref<MonthlyBudgetItem[]>([])
  const categories = ref<MonthlyBudgetCategory[]>([])
  const selected = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  let unsubscribe: (() => void) | null = null
  let unsubscribeCategories: (() => void) | null = null

  const sorted = computed(() => [...items.value].sort((a, b) => b.id.localeCompare(a.id)))

  function start() {
    if (unsubscribe || !auth.uid) return
    loading.value = true
    error.value = null
    unsubscribe = svc().subscribeMonths(
      auth.uid,
      (data) => { items.value = data; loading.value = false },
      (e) => {
        if (import.meta.env.DEV) console.error('[monthlyBudgets]', e)
        items.value = []
        loading.value = false
        error.value = 'Could not load budgets. Please try again.'
      },
    )
  }

  function select(month: string | null) {
    unsubscribeCategories?.()
    unsubscribeCategories = null
    categories.value = []
    selected.value = month
    if (!month || !auth.uid) return
    unsubscribeCategories = svc().subscribeCategories(
      auth.uid,
      month,
      (data) => { categories.value = data },
      (e) => {
        if (import.meta.env.DEV) console.error('[monthlyBudgets]', e)
        categories.value = []
        error.value = 'Could not load budget categories. Please try again.'
      },
    )
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    select(null)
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
      if (import.meta.env.DEV) console.error('[monthlyBudgets]', e)
      error.value = MESSAGES.find(([E]) => e instanceof E)?.[1] ?? 'Something went wrong. Please try again.'
      return false
    }
  }

  const fail = (msg: string) => { error.value = msg; return Promise.resolve(false) }

  function create(month: string, source: MonthSource) {
    if (!isValidMonthKey(month)) return fail('Enter the month as YYYY-MM, e.g. 2026-12.')
    if (items.value.some((m) => m.id === month)) return fail('This month already exists.')
    if (source.kind === 'template' && !source.categories.length) return fail('The template has no categories.')
    return run((uid) => svc().createMonth(uid, month, source))
  }

  function withAmount(text: string, action: (uid: string, cents: number) => Promise<unknown>) {
    const r = validateAllocation(text)
    if ('error' in r) return fail(r.error)
    return run((uid) => action(uid, r.cents))
  }

  return {
    items, categories, selected, loading, error, sorted, start, stop, init, select, create,
    setAllocation: (month: string, categoryId: string, text: string) =>
      withAmount(text, (uid, cents) => svc().setAllocation(uid, month, categoryId, cents)),
    addCategory: (month: string, categoryId: string, text: string) =>
      withAmount(text, (uid, cents) => svc().addCategory(uid, month, categoryId, cents)),
    removeCategory: (month: string, categoryId: string) => run((uid) => svc().removeCategory(uid, month, categoryId)),
    remove: (month: string) => run((uid) => svc().deleteMonth(uid, month)),
  }
})
