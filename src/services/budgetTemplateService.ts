import type { BudgetTemplate } from '@shared/types'

export type BudgetTemplateItem = BudgetTemplate & { id: string }
export type BudgetTemplateInput = BudgetTemplate

export interface BudgetTemplateService {
  subscribe(uid: string, onData: (items: BudgetTemplateItem[]) => void, onError: (e: unknown) => void): () => void
  create(uid: string, input: BudgetTemplateInput): Promise<string>
  update(uid: string, id: string, input: BudgetTemplateInput): Promise<void>
  remove(uid: string, id: string): Promise<void>
}
