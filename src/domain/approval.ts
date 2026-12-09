import type { Expense, MonthlyBudget, MonthlyBudgetCategory, MonthlyStatement } from '@shared/types'
import { ragFlag, recomputeCategory } from '@/domain/monthlyBudget'
import { sumCents } from '@/domain/money'

export type ApprovalErrorCode = 'NOT_READY' | 'ALREADY_APPROVED' | 'BUDGET_MISSING' | 'CATEGORY_MISSING' | 'CARD_MISSING' | 'INSTALLMENT_CATEGORY' | 'PLAN_INACTIVE' | 'CATEGORY_NOT_INSTALLMENT'

export class ApprovalError extends Error {
  constructor(readonly code: ApprovalErrorCode, message: string, readonly categoryId?: string) {
    super(message)
    this.name = 'ApprovalError'
  }
}

export interface ApprovalResult {
  budget: MonthlyBudget
  categories: MonthlyBudgetCategory[]
  statement: MonthlyStatement | null
}

const isReady = (e: Expense): boolean =>
  e.items.length > 0 &&
  e.items.every((i) => i.categoryId && i.amount > 0) &&
  !!e.paymentMethod &&
  (e.paymentMethod !== 'CREDIT_CARD' || !!e.creditCardId)

export function computeApproval(
  expense: Expense,
  budget: MonthlyBudget | null,
  rows: Record<string, MonthlyBudgetCategory | undefined>,
  statement: MonthlyStatement | null,
  installmentCategories: Record<string, boolean | undefined> = {},
): ApprovalResult {
  if (expense.status !== 'DRAFT') throw new ApprovalError('ALREADY_APPROVED', 'This expense is already approved.')
  if (!isReady(expense)) throw new ApprovalError('NOT_READY', 'Complete the draft before approving it.')
  const blocked = expense.items.find((i) => installmentCategories[i.categoryId!])
  if (blocked) throw new ApprovalError('INSTALLMENT_CATEGORY', `Category ${blocked.categoryId} only accepts installment payments.`, blocked.categoryId!)
  if (!budget) throw new ApprovalError('BUDGET_MISSING', `No budget exists for ${expense.monthKey}; create it first.`)

  const byCategory = new Map<string, number[]>()
  for (const i of expense.items) byCategory.set(i.categoryId!, [...(byCategory.get(i.categoryId!) ?? []), i.amount])

  const categories = [...byCategory].map(([id, amounts]) => {
    const row = rows[id]
    if (!row) throw new ApprovalError('CATEGORY_MISSING', `Category ${id} has no budget in ${expense.monthKey}.`, id)
    return recomputeCategory({ ...row, spentAmount: row.spentAmount + sumCents(amounts) })
  })

  const total = sumCents(expense.items.map((i) => i.amount))
  const totalSpent = budget.totalSpent + total
  const base: MonthlyStatement = statement ?? { previousRevolvingBalance: 0, currentRevolvingCharges: 0, totalInstallmentsDue: 0, totalStatementBalance: 0 }
  return {
    budget: { ...budget, totalSpent, statusFlag: ragFlag(totalSpent, budget.totalAllocated) },
    categories,
    statement: expense.paymentMethod === 'CREDIT_CARD'
      ? { ...base, currentRevolvingCharges: base.currentRevolvingCharges + total, totalStatementBalance: base.totalStatementBalance + total }
      : null,
  }
}
