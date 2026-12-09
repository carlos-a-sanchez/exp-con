import { computed, ref, shallowRef, watch, type WatchStopHandle } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import { getInstallmentPlanService } from '@/stores/installmentPlans'
import { ApprovalError } from '@/domain/approval'
import { isInstallmentCategory } from '@/domain/category'
import { validateInstallmentPayment, type InstallmentPaymentErrors, type InstallmentPaymentRawInput } from '@/domain/installmentPayment'
import type { InstallmentPlanItem } from '@/services/installmentPlanService'
import type { InstallmentPaymentService } from '@/services/installmentPaymentService'

let service: InstallmentPaymentService | null = null
export const setInstallmentPaymentService = (s: InstallmentPaymentService) => { service = s }
const svc = (): InstallmentPaymentService => {
  if (!service) throw new Error('InstallmentPaymentService not configured')
  return service
}

export type PlanOption = InstallmentPlanItem & { cardId: string; cardName: string }
export type PlanEligibility = 'OK' | 'NO_INSTALLMENT_CATEGORY' | 'CATEGORY_NOT_FLAGGED'

export const useInstallmentPaymentsStore = defineStore('installmentPayments', () => {
  const auth = useAuthStore()
  const categories = useCategoriesStore()
  const cards = useCreditCardsStore()
  const byCard = shallowRef<Record<string, InstallmentPlanItem[]>>({})
  const error = ref<string | null>(null)
  const fieldErrors = ref<InstallmentPaymentErrors>({})
  const submitting = ref(false)
  const unsubs = new Map<string, () => void>()
  let stopWatch: WatchStopHandle | null = null

  const plans = computed<PlanOption[]>(() =>
    cards.active.flatMap((c) => (byCard.value[c.id] ?? []).filter((p) => p.active).map((p) => ({ ...p, cardId: c.id, cardName: c.name }))))
  const hasInstallmentCategory = computed(() => categories.active.some(isInstallmentCategory))

  function sync(cardIds: string[]) {
    const uid = auth.uid
    for (const [id, off] of unsubs) if (!cardIds.includes(id)) { off(); unsubs.delete(id); const { [id]: _, ...rest } = byCard.value; byCard.value = rest }
    if (!uid) return
    for (const id of cardIds) {
      if (unsubs.has(id)) continue
      unsubs.set(id, getInstallmentPlanService().subscribe(
        uid, id,
        (data) => { byCard.value = { ...byCard.value, [id]: data } },
        (e) => { if (import.meta.env.DEV) console.error('[installmentPayments]', e); error.value = 'Could not load installment plans. Please try again.' },
      ))
    }
  }

  function start() {
    stopWatch ??= watch(() => cards.active.map((c) => c.id).join('|'), () => sync(cards.active.map((c) => c.id)), { immediate: true })
  }

  function stop() {
    stopWatch?.()
    stopWatch = null
    unsubs.forEach((off) => off())
    unsubs.clear()
    byCard.value = {}
    error.value = null
    fieldErrors.value = {}
    submitting.value = false
  }

  function eligibility(planId: string | null): PlanEligibility {
    if (!hasInstallmentCategory.value) return 'NO_INSTALLMENT_CATEGORY'
    const plan = plans.value.find((p) => p.id === planId)
    return plan && !isInstallmentCategory(categories.byId.get(plan.linkedCategoryId)) ? 'CATEGORY_NOT_FLAGGED' : 'OK'
  }

  async function submit(raw: InstallmentPaymentRawInput): Promise<boolean> {
    if (submitting.value) return false
    error.value = null
    const v = validateInstallmentPayment(raw)
    fieldErrors.value = v.ok ? {} : v.errors
    if (!v.ok) return false
    const plan = plans.value.find((p) => p.id === v.value.planId)
    if (!plan || !auth.uid) { error.value = 'This installment plan is no longer available.'; return false }
    if (eligibility(plan.id) !== 'OK') {
      error.value = `Category "${categories.resolve(plan.linkedCategoryId).name}" must be flagged as an installment category in the Categories screen.`
      return false
    }
    submitting.value = true
    try {
      await svc().pay(auth.uid, { ...v.value, cardId: plan.cardId })
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.error('[installmentPayments]', e)
      error.value = e instanceof ApprovalError
        ? e.code === 'CATEGORY_MISSING' && e.categoryId
          ? `Category "${categories.resolve(e.categoryId).name}" has no budget for ${v.value.monthKey}; add it to the budget first.`
          : e.message
        : 'Could not record the payment. Please try again.'
      return false
    } finally {
      submitting.value = false
    }
  }

  return { plans, error, fieldErrors, submitting, hasInstallmentCategory, start, stop, eligibility, submit }
})
