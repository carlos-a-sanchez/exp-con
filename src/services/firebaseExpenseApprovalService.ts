import { doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore'
import type { Category, Expense, MonthlyBudget, MonthlyBudgetCategory, MonthlyStatement } from '@shared/types'
import { userPath } from '@/services/paths'
import { ApprovalError, computeApproval } from '@/domain/approval'
import { isInstallmentCategory } from '@/domain/category'
import type { ExpenseApprovalService } from '@/services/expenseApprovalService'

export function createFirebaseExpenseApprovalService(db: Firestore): ExpenseApprovalService {
  return {
    approve: (uid, expenseId) =>
      runTransaction(db, async (tx) => {
        const expenseRef = doc(db, userPath(uid, 'expenses', expenseId))
        const expSnap = await tx.get(expenseRef)
        if (!expSnap.exists()) throw new ApprovalError('NOT_READY', 'This expense no longer exists.')
        const expense = expSnap.data() as Expense
        if (expense.status !== 'DRAFT') throw new ApprovalError('ALREADY_APPROVED', 'This expense is already approved.')

        const monthRef = doc(db, userPath(uid, 'monthlyBudgets', expense.monthKey))
        const monthSnap = await tx.get(monthRef)
        const catIds = [...new Set(expense.items.map((i) => i.categoryId).filter((c): c is string => !!c))]
        const catRefs = catIds.map((id) => doc(db, userPath(uid, 'monthlyBudgets', expense.monthKey, 'categories', id)))
        const catSnaps = await Promise.all(catRefs.map((r) => tx.get(r)))
        const defSnaps = await Promise.all(catIds.map((id) => tx.get(doc(db, userPath(uid, 'categories', id)))))

        let stmtRef = null
        let stmtSnap = null
        if (expense.paymentMethod === 'CREDIT_CARD' && expense.creditCardId) {
          const cardSnap = await tx.get(doc(db, userPath(uid, 'creditCards', expense.creditCardId)))
          if (!cardSnap.exists()) throw new ApprovalError('CARD_MISSING', 'The credit card for this expense no longer exists.')
          stmtRef = doc(db, userPath(uid, 'creditCards', expense.creditCardId, 'monthlyStatements', expense.monthKey))
          stmtSnap = await tx.get(stmtRef)
        }

        const rows: Record<string, MonthlyBudgetCategory | undefined> = {}
        catIds.forEach((id, i) => { if (catSnaps[i].exists()) rows[id] = catSnaps[i].data() as MonthlyBudgetCategory })
        const result = computeApproval(
          expense,
          monthSnap.exists() ? (monthSnap.data() as MonthlyBudget) : null,
          rows,
          stmtSnap?.exists() ? (stmtSnap.data() as MonthlyStatement) : null,
          Object.fromEntries(catIds.map((id, i) => [id, defSnaps[i].exists() && isInstallmentCategory(defSnaps[i].data() as Category)])),
        )

        tx.update(expenseRef, { status: 'APPROVED', approvedAt: serverTimestamp(), updatedAt: serverTimestamp() })
        tx.update(monthRef, { totalSpent: result.budget.totalSpent, statusFlag: result.budget.statusFlag })
        result.categories.forEach((c) =>
          tx.update(catRefs[catIds.indexOf(c.categoryId)], { spentAmount: c.spentAmount, remainingAmount: c.remainingAmount, flag: c.flag }))
        if (stmtRef && result.statement) tx.set(stmtRef, result.statement)
      }),
  }
}
