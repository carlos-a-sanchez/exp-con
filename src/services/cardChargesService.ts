import type { Expense } from '@shared/types'

export type CardCharge = Expense & { id: string }

export interface CardChargesService {
  subscribe(uid: string, cardId: string, monthKey: string, onData: (items: CardCharge[]) => void, onError: (e: unknown) => void): () => void
}
