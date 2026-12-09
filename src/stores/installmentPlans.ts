import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import {
  buildPlan, validateInstallmentPlanInput, type InstallmentPlanErrors, type InstallmentPlanRawInput,
} from '@/domain/installments'
import type { InstallmentPlanItem, InstallmentPlanPatch, InstallmentPlanService, InstallmentProcessingService } from '@/services/installmentPlanService'

let service: InstallmentPlanService | null = null
let processing: InstallmentProcessingService | null = null
export const setInstallmentPlanService = (s: InstallmentPlanService) => { service = s }
export const setInstallmentProcessingService = (s: InstallmentProcessingService) => { processing = s }
export const getInstallmentPlanService = (): InstallmentPlanService => {
  if (!service) throw new Error('InstallmentPlanService not configured')
  return service
}
const proc = (): InstallmentProcessingService => {
  if (!processing) throw new Error('InstallmentProcessingService not configured')
  return processing
}

export const useInstallmentPlansStore = defineStore('installmentPlans', () => {
  const auth = useAuthStore()
  const raw = ref<InstallmentPlanItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const processError = ref<string | null>(null)
  const fieldErrors = ref<InstallmentPlanErrors>({})
  let unsubscribe: (() => void) | null = null
  let cardId: string | null = null

  const items = computed(() => raw.value.filter((p) => p.active))

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    cardId = null
    raw.value = []
    loading.value = false
    error.value = null
    processError.value = null
    fieldErrors.value = {}
  }

  function load(id: string) {
    if (unsubscribe && cardId === id) return
    stop()
    if (!auth.uid) return
    cardId = id
    loading.value = true
    unsubscribe = getInstallmentPlanService().subscribe(
      auth.uid, id,
      (data) => { raw.value = data; loading.value = false },
      (e) => {
        if (import.meta.env.DEV) console.error('[installmentPlans]', e)
        raw.value = []
        loading.value = false
        error.value = 'Could not load installment plans. Please try again.'
      },
    )
  }

  async function run(action: (uid: string, cardId: string) => Promise<unknown>): Promise<boolean> {
    error.value = null
    try {
      if (!auth.uid || !cardId) throw new Error('Not ready')
      await action(auth.uid, cardId)
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.error('[installmentPlans]', e)
      error.value = 'Something went wrong. Please try again.'
      return false
    }
  }

  const check = (input: InstallmentPlanRawInput) => {
    const r = validateInstallmentPlanInput(input)
    fieldErrors.value = r.ok ? {} : r.errors
    return r.ok ? r.value : null
  }

  async function process(id: string, monthKey: string): Promise<boolean> {
    processError.value = null
    if (monthKey > new Date().toISOString().slice(0, 7)) return false
    try {
      if (!auth.uid) throw new Error('Not authenticated')
      await proc().process(auth.uid, id, monthKey)
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.error('[installmentPlans]', e)
      processError.value = 'Could not process this month\'s installments. Please try again.'
      return false
    }
  }

  return {
    items, loading, error, processError, fieldErrors, load, stop, process,
    validate: (input: InstallmentPlanRawInput) => !!check(input),
    async create(input: InstallmentPlanRawInput) {
      const v = check(input)
      return v ? run((uid, c) => getInstallmentPlanService().create(uid, c, buildPlan(v))) : false
    },
    async update(id: string, input: InstallmentPlanRawInput) {
      const v = check(input)
      if (!v) return false
      const existing = raw.value.find((p) => p.id === id)
      const patch: InstallmentPlanPatch = existing?.lastProcessedMonth
        ? { description: v.description, linkedCategoryId: v.linkedCategoryId }
        : buildPlan(v)
      return run((uid, c) => getInstallmentPlanService().update(uid, c, id, patch))
    },
    archive: (id: string) => run((uid, c) => getInstallmentPlanService().archive(uid, c, id)),
  }
})
