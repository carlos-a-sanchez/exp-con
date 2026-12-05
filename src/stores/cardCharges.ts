import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { chargesTotal, sortCharges } from '@/domain/cardCharges'
import type { CardCharge, CardChargesService } from '@/services/cardChargesService'

let service: CardChargesService | null = null
export const setCardChargesService = (s: CardChargesService) => { service = s }
const svc = (): CardChargesService => {
  if (!service) throw new Error('CardChargesService not configured')
  return service
}

export const useCardChargesStore = defineStore('cardCharges', () => {
  const auth = useAuthStore()
  const raw = ref<CardCharge[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  let unsub: (() => void) | null = null

  const items = computed(() => sortCharges(raw.value))
  const total = computed(() => chargesTotal(raw.value))

  function stop() {
    unsub?.()
    unsub = null
    raw.value = []
    loading.value = false
    error.value = null
  }

  function load(cardId: string, monthKey: string) {
    stop()
    if (!auth.uid) return
    loading.value = true
    unsub = svc().subscribe(
      auth.uid, cardId, monthKey,
      (data) => { raw.value = data; loading.value = false },
      (e) => {
        if (import.meta.env.DEV) console.error('[cardCharges]', e)
        raw.value = []
        loading.value = false
        error.value = 'Could not load charges. Please try again.'
      },
    )
  }

  return { items, total, loading, error, load, stop }
})
