import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { validateCreditCardInput, type CreditCardErrors, type CreditCardRawInput } from '@/domain/creditCard'
import type { CreditCardInput, CreditCardItem, CreditCardService } from '@/services/creditCardService'

let service: CreditCardService | null = null
export const setCreditCardService = (s: CreditCardService) => { service = s }
const svc = (): CreditCardService => {
  if (!service) throw new Error('CreditCardService not configured')
  return service
}

export const UNKNOWN_CARD = { name: 'Unknown card', bank: '', last4: '----', closingDay: 1, dueDay: 1, creditLimit: 0, active: false, createdAt: null }

export const useCreditCardsStore = defineStore('creditCards', () => {
  const auth = useAuthStore()
  const items = ref<CreditCardItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const fieldErrors = ref<CreditCardErrors>({})
  let unsubscribe: (() => void) | null = null

  const active = computed(() =>
    items.value.filter((c) => c.active).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })))
  const byId = computed(() => new Map(items.value.map((c) => [c.id, c])))
  const resolve = (id: string): CreditCardItem => byId.value.get(id) ?? { id, ...UNKNOWN_CARD }

  function start() {
    if (unsubscribe || !auth.uid) return
    loading.value = true
    error.value = null
    unsubscribe = svc().subscribe(
      auth.uid,
      (data) => { items.value = data; loading.value = false },
      (e) => {
        if (import.meta.env.DEV) console.error('[creditCards]', e)
        items.value = []
        loading.value = false
        error.value = 'Could not load cards. Please try again.'
      },
    )
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    items.value = []
    loading.value = false
    error.value = null
    fieldErrors.value = {}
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
      if (import.meta.env.DEV) console.error('[creditCards]', e)
      error.value = 'Something went wrong. Please try again.'
      return false
    }
  }

  function check(raw: CreditCardRawInput): CreditCardInput | null {
    const r = validateCreditCardInput(raw)
    fieldErrors.value = r.ok ? {} : r.errors
    return r.ok ? r.value : null
  }

  return {
    items, loading, error, fieldErrors, active, byId, resolve, start, stop, init,
    validate: (raw: CreditCardRawInput) => !!check(raw),
    create(raw: CreditCardRawInput) {
      const v = check(raw)
      return v ? run((uid) => svc().create(uid, v)) : Promise.resolve(false)
    },
    update(id: string, raw: CreditCardRawInput) {
      const v = check(raw)
      return v ? run((uid) => svc().update(uid, id, v)) : Promise.resolve(false)
    },
    archive: (id: string) => run((uid) => svc().archive(uid, id)),
  }
})
