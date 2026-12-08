import type { BudgetTemplateCategory, MonthlyBudget, MonthlyBudgetCategory } from '@shared/types'

export type MonthlyBudgetItem = MonthlyBudget & { id: string }
export type MonthSource =
  | { kind: 'template'; categories: BudgetTemplateCategory[] }
  | { kind: 'clone'; from: string }
  | { kind: 'blank' }

export class MonthExistsError extends Error {}
export class SourceMonthNotFoundError extends Error {}
export class CategoryAlreadyInMonthError extends Error {}
export class CategoryHasSpendingError extends Error {}
export class MonthHasSpendingError extends Error {}

export interface MonthlyBudgetService {
  subscribeMonths(uid: string, onData: (items: MonthlyBudgetItem[]) => void, onError: (e: unknown) => void): () => void
  subscribeCategories(uid: string, month: string, onData: (items: MonthlyBudgetCategory[]) => void, onError: (e: unknown) => void): () => void
  createMonth(uid: string, month: string, source: MonthSource): Promise<void>
  setAllocation(uid: string, month: string, categoryId: string, cents: number): Promise<void>
  addCategory(uid: string, month: string, categoryId: string, cents: number): Promise<void>
  removeCategory(uid: string, month: string, categoryId: string): Promise<void>
  deleteMonth(uid: string, month: string): Promise<void>
}
