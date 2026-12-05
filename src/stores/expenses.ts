import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { DEFAULT_FILTERS, filterExpenses, monthOptions, sortExpenses, totalOf, type ExpenseFilters } from '@/domain/expenseList'
import type { ExpenseListItem, ExpenseListService } from '@/services/expenseListService'

let service: ExpenseListService | null = null
export const setExpenseListService = (s: ExpenseListService) => { service = s }
const svc = (): ExpenseListService => {
  if (!service) throw new Error('ExpenseListService not configured')
  return service
}

export const useExpensesStore = defineStore('expenses', () => {
  const auth = useAuthStore()
  const items = ref<ExpenseListItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const filters = reactive<ExpenseFilters>({ ...DEFAULT_FILTERS })
  let unsubscribe: (() => void) | null = null

  const sorted = computed(() => sortExpenses(items.value))
  const filtered = computed(() => filterExpenses(sorted.value, filters))
  const total = computed(() => totalOf(filtered.value))
  const months = computed(() => monthOptions(items.value))
  const get = (id: string) => items.value.find((e) => e.id === id)

  function start() {
    if (unsubscribe || !auth.uid) return
    loading.value = true
    error.value = null
    unsubscribe = svc().subscribe(
      auth.uid,
      (data) => { items.value = data; loading.value = false },
      (e) => {
        if (import.meta.env.DEV) console.error('[expenses]', e)
        items.value = []
        loading.value = false
        error.value = 'Could not load expenses. Please try again.'
      },
    )
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    items.value = []
    loading.value = false
    error.value = null
    Object.assign(filters, DEFAULT_FILTERS)
  }

  function init() {
    return watch(() => auth.uid, (uid) => { stop(); if (uid) start() }, { immediate: true })
  }

  return { items, loading, error, filters, filtered, total, months, get, start, stop, init }
})
