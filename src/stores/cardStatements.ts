import { ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import type { CardStatements, CardStatementsService } from '@/services/cardStatementsService'

let service: CardStatementsService | null = null
export const setCardStatementsService = (s: CardStatementsService) => { service = s }
const svc = (): CardStatementsService => {
  if (!service) throw new Error('CardStatementsService not configured')
  return service
}

export const useCardStatementsStore = defineStore('cardStatements', () => {
  const auth = useAuthStore()
  const statements = ref<CardStatements>({})
  const error = ref<string | null>(null)
  let unsub: (() => void) | null = null

  function stop() {
    unsub?.()
    unsub = null
    statements.value = {}
    error.value = null
  }

  function load(cardIds: string[], monthKey: string) {
    stop()
    if (!auth.uid || !cardIds.length) return
    unsub = svc().subscribe(
      auth.uid, cardIds, monthKey,
      (data) => { statements.value = data },
      (e) => {
        if (import.meta.env.DEV) console.error('[cardStatements]', e)
        statements.value = {}
        error.value = 'Could not load card balances. Please try again.'
      },
    )
  }

  const balanceOf = (cardId: string): number => statements.value[cardId]?.totalStatementBalance ?? 0

  const installmentsOf = (cardId: string): number => statements.value[cardId]?.totalInstallmentsDue ?? 0

  return { statements, error, load, stop, balanceOf, installmentsOf }
})
