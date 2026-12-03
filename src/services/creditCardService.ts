import type { CreditCard } from '@shared/types'
import type { CreditCardInput } from '@/domain/creditCard'

export type CreditCardItem = CreditCard & { id: string }
export type { CreditCardInput }

export interface CreditCardService {
  subscribe(uid: string, onData: (items: CreditCardItem[]) => void, onError: (e: unknown) => void): () => void
  create(uid: string, input: CreditCardInput): Promise<string>
  update(uid: string, id: string, input: CreditCardInput): Promise<void>
  archive(uid: string, id: string): Promise<void>
}
