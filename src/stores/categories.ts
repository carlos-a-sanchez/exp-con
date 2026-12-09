import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { normalizeName, validateCategoryName } from '@/domain/category'
import type { CategoryInput, CategoryItem, CategoryService } from '@/services/categoryService'

let service: CategoryService | null = null
export const setCategoryService = (s: CategoryService) => { service = s }
const svc = (): CategoryService => {
  if (!service) throw new Error('CategoryService not configured')
  return service
}

export const UNKNOWN_CATEGORY = { name: 'Unknown category', icon: 'mdi-help-circle', color: '#9E9E9E', active: false, isInstallment: false }

export const useCategoriesStore = defineStore('categories', () => {
  const auth = useAuthStore()
  const items = ref<CategoryItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  let unsubscribe: (() => void) | null = null

  const active = computed(() =>
    items.value.filter((c) => c.active).sort((a, b) => a.name.localeCompare(b.name)))
  const byId = computed(() => new Map(items.value.map((c) => [c.id, c])))
  const resolve = (id: string) => byId.value.get(id) ?? { id, ...UNKNOWN_CATEGORY }

  function start() {
    if (unsubscribe || !auth.uid) return
    loading.value = true
    error.value = null
    unsubscribe = svc().subscribe(
      auth.uid,
      (data) => { items.value = data; loading.value = false },
      (e) => {
        if (import.meta.env.DEV) console.error('[categories]', e)
        items.value = []
        loading.value = false
        error.value = 'Could not load categories. Please try again.'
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
      if (import.meta.env.DEV) console.error('[categories]', e)
      error.value = 'Something went wrong. Please try again.'
      return false
    }
  }

  function invalid(name: string, ignoreId?: string): boolean {
    const msg = validateCategoryName(name, items.value, ignoreId)
    error.value = msg
    return !!msg
  }

  const isValidName = (name: string, ignoreId?: string) => !invalid(name, ignoreId)

  return {
    items, loading, error, active, byId, resolve, start, stop, init, isValidName,
    create(input: CategoryInput) {
      if (invalid(input.name)) return Promise.resolve(false)
      return run((uid) => svc().create(uid, { ...input, name: normalizeName(input.name) }))
    },
    update(id: string, patch: Partial<CategoryInput>) {
      if (patch.name !== undefined) {
        if (invalid(patch.name, id)) return Promise.resolve(false)
        patch = { ...patch, name: normalizeName(patch.name) }
      }
      return run((uid) => svc().update(uid, id, patch))
    },
    deactivate: (id: string) => run((uid) => svc().deactivate(uid, id)),
  }
})
