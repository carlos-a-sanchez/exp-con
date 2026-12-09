import { collection, doc, getDocs, query, runTransaction, where, type Firestore } from 'firebase/firestore'
import type { InstallmentPlan, MonthlyBudgetCategory, MonthlyStatement } from '@shared/types'
import { userPath } from '@/services/paths'
import {
  applyInstallmentsToCategory, applyInstallmentsToStatement, applyPlanToMonth, installmentDue, isDue, type InstallmentPlanData,
} from '@/domain/installments'
import type { InstallmentProcessingService } from '@/services/installmentPlanService'

export function createFirebaseInstallmentProcessingService(db: Firestore): InstallmentProcessingService {
  return {
    async process(uid, cardId, monthKey) {
      const plansPath = userPath(uid, 'creditCards', cardId, 'installmentPlans')
      const ids = (await getDocs(query(collection(db, plansPath), where('active', '==', true)))).docs.map((d) => d.id)
      if (!ids.length) return

      await runTransaction(db, async (tx) => {
        const planSnaps = await Promise.all(ids.map((id) => tx.get(doc(db, plansPath, id))))
        const due = planSnaps
          .filter((s) => s.exists() && isDue(s.data() as InstallmentPlan, monthKey))
          .map((s) => ({ ref: s.ref, plan: s.data() as InstallmentPlanData }))
        if (!due.length) return

        const stmtRef = doc(db, userPath(uid, 'creditCards', cardId, 'monthlyStatements', monthKey))
        const stmtSnap = await tx.get(stmtRef)
        const budgetExists = (await tx.get(doc(db, userPath(uid, 'monthlyBudgets', monthKey)))).exists()

        const byCategory = new Map<string, number>()
        for (const { plan } of due) byCategory.set(plan.linkedCategoryId, (byCategory.get(plan.linkedCategoryId) ?? 0) + installmentDue(plan))
        const rows = budgetExists
          ? await Promise.all([...byCategory].map(async ([id, amount]) => {
              const ref = doc(db, userPath(uid, 'monthlyBudgets', monthKey, 'categories', id))
              const snap = await tx.get(ref)
              return snap.exists() ? { ref, row: snap.data() as MonthlyBudgetCategory, amount } : null
            }))
          : []

        const total = [...byCategory.values()].reduce((a, b) => a + b, 0)
        tx.set(stmtRef, applyInstallmentsToStatement(stmtSnap.exists() ? (stmtSnap.data() as MonthlyStatement) : null, total))
        for (const { ref, plan } of due) {
          const next = applyPlanToMonth(plan, monthKey)
          tx.update(ref, { remainingMonths: next.remainingMonths, lastProcessedMonth: next.lastProcessedMonth, active: next.active })
        }
        for (const r of rows) {
          if (!r) continue
          const next = applyInstallmentsToCategory(r.row, r.amount)
          tx.update(r.ref, { installmentsAmount: next.installmentsAmount, remainingAmount: next.remainingAmount, flag: next.flag })
        }
      })
    },
  }
}
