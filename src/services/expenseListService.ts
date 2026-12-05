import type { Expense } from '@shared/types'

export type ExpenseListItem = Expense & { id: string }

export interface ExpenseListService {
  subscribe(uid: string, onData: (items: ExpenseListItem[]) => void, onError: (e: unknown) => void): () => void
}
