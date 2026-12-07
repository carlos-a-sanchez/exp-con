import type { Expense } from '@shared/types'

export type DraftItem = Expense & { id: string }
export type DraftPatch = Pick<Expense, 'merchant' | 'date' | 'monthKey' | 'paymentMethod' | 'creditCardId' | 'items' | 'totalAmount'>

export interface ExpenseDraftService {
  subscribeDrafts(uid: string, onData: (items: DraftItem[]) => void, onError: (e: unknown) => void): () => void
  subscribeDraft(uid: string, id: string, onData: (item: DraftItem | null) => void, onError: (e: unknown) => void): () => void
  createManual(uid: string, draft: Expense): Promise<string>
  save(uid: string, id: string, patch: DraftPatch): Promise<void>
  delete(uid: string, id: string): Promise<void>
  getImageUrl(path: string): Promise<string>
}
