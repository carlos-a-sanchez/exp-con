import { collection, doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore'
import type { Category, InstallmentPlan, MonthlyBudget, MonthlyBudgetCategory } from '@shared/types'
import { userPath } from '@/services/paths'
import { ApprovalError } from '@/domain/approval'
import { isInstallmentCategory } from '@/domain/category'
import { computeInstallmentPayment } from '@/domain/installmentPayment'
import type { InstallmentPaymentService } from '@/services/installmentPaymentService'

export function createFirebaseInstallmentPaymentService(db: Firestore): InstallmentPaymentService {
  return {
    pay: (uid, { cardId, ...input }) =>
      runTransaction(db, async (tx) => {
        const planSnap = await tx.get(doc(db, userPath(uid, 'creditCards', cardId, 'installmentPlans', input.planId)))
        if (!planSnap.exists()) throw new ApprovalError('PLAN_INACTIVE', 'This installment plan no longer exists.')
        const plan = planSnap.data() as InstallmentPlan

        const categoryId = plan.linkedCategoryId
        const catSnap = await tx.get(doc(db, userPath(uid, 'categories', categoryId)))
        const monthRef = doc(db, userPath(uid, 'monthlyBudgets', input.monthKey))
        const rowRef = doc(db, userPath(uid, 'monthlyBudgets', input.monthKey, 'categories', categoryId))
        const [monthSnap, rowSnap] = await Promise.all([tx.get(monthRef), tx.get(rowRef)])

        const result = computeInstallmentPayment(
          input,
          plan,
          catSnap.exists() && isInstallmentCategory(catSnap.data() as Category),
          monthSnap.exists() ? (monthSnap.data() as MonthlyBudget) : null,
          rowSnap.exists() ? (rowSnap.data() as MonthlyBudgetCategory) : undefined,
        )

        const expenseRef = doc(collection(db, userPath(uid, 'expenses')))
        tx.set(expenseRef, { ...result.expense, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), approvedAt: serverTimestamp() })
        tx.update(monthRef, { totalSpent: result.budget.totalSpent, statusFlag: result.budget.statusFlag })
        tx.update(rowRef, {
          spentAmount: result.row.spentAmount, installmentsAmount: result.row.installmentsAmount,
          remainingAmount: result.row.remainingAmount, flag: result.row.flag,
        })
        return expenseRef.id
      }),
  }
}
