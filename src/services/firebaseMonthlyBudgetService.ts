import { collection, doc, getDoc, getDocs, limit, onSnapshot, query, runTransaction, where, type Firestore } from 'firebase/firestore'
import type { MonthlyBudget, MonthlyBudgetCategory } from '@shared/types'
import { userPath } from '@/services/paths'
import { buildFromClone, buildFromTemplate, buildMonth, canDeleteMonth, ragFlag, recomputeCategory } from '@/domain/monthlyBudget'
import {
  CategoryAlreadyInMonthError, CategoryHasSpendingError, MonthExistsError, MonthHasSpendingError, SourceMonthNotFoundError,
  type MonthlyBudgetItem, type MonthlyBudgetService, type MonthSource,
} from '@/services/monthlyBudgetService'

export function createFirebaseMonthlyBudgetService(db: Firestore): MonthlyBudgetService {
  const monthRef = (uid: string, month: string) => doc(db, userPath(uid, 'monthlyBudgets', month))
  const catsCol = (uid: string, month: string) => collection(db, userPath(uid, 'monthlyBudgets', month, 'categories'))
  const catRef = (uid: string, month: string, id: string) => doc(db, userPath(uid, 'monthlyBudgets', month, 'categories', id))

  async function sourceCategories(uid: string, source: MonthSource): Promise<MonthlyBudgetCategory[]> {
    if (source.kind === 'template') return buildFromTemplate(source.categories)
    if (source.kind === 'blank') return []
    if (!(await getDoc(monthRef(uid, source.from))).exists()) throw new SourceMonthNotFoundError()
    const snap = await getDocs(catsCol(uid, source.from))
    return buildFromClone(snap.docs.map((d) => d.data() as MonthlyBudgetCategory))
  }

  function adjust(
    uid: string, month: string, categoryId: string,
    change: (cat: MonthlyBudgetCategory | null) => MonthlyBudgetCategory | null,
  ) {
    return runTransaction(db, async (tx) => {
      const [m, c] = await Promise.all([tx.get(monthRef(uid, month)), tx.get(catRef(uid, month, categoryId))])
      if (!m.exists()) throw new Error(`Month ${month} not found`)
      const budget = m.data() as MonthlyBudget
      const before = c.exists() ? (c.data() as MonthlyBudgetCategory) : null
      const after = change(before)
      const totalAllocated = budget.totalAllocated - (before?.allocatedAmount ?? 0) + (after?.allocatedAmount ?? 0)
      const totalSpent = budget.totalSpent - (before?.spentAmount ?? 0) + (after?.spentAmount ?? 0)
      if (after) tx.set(catRef(uid, month, categoryId), after)
      else tx.delete(catRef(uid, month, categoryId))
      tx.update(monthRef(uid, month), { totalAllocated, totalSpent, statusFlag: ragFlag(totalSpent, totalAllocated) })
    })
  }

  const fresh = (categoryId: string, allocatedAmount: number) =>
    recomputeCategory({ categoryId, allocatedAmount, spentAmount: 0, remainingAmount: 0, flag: 'GREEN' })

  return {
    subscribeMonths: (uid, onData, onError) =>
      onSnapshot(
        collection(db, userPath(uid, 'monthlyBudgets')),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as MonthlyBudget) }) as MonthlyBudgetItem)),
        onError,
      ),
    subscribeCategories: (uid, month, onData, onError) =>
      onSnapshot(catsCol(uid, month), (snap) => onData(snap.docs.map((d) => d.data() as MonthlyBudgetCategory)), onError),

    async createMonth(uid, month, source) {
      const cats = await sourceCategories(uid, source)
      await runTransaction(db, async (tx) => {
        if ((await tx.get(monthRef(uid, month))).exists()) throw new MonthExistsError()
        tx.set(monthRef(uid, month), buildMonth(month, cats))
        cats.forEach((c) => tx.set(catRef(uid, month, c.categoryId), c))
      })
    },

    setAllocation: (uid, month, categoryId, cents) =>
      adjust(uid, month, categoryId, (c) => {
        if (!c) throw new Error('Category not in month')
        return recomputeCategory({ ...c, allocatedAmount: cents })
      }),

    addCategory: (uid, month, categoryId, cents) =>
      adjust(uid, month, categoryId, (c) => {
        if (c) throw new CategoryAlreadyInMonthError()
        return fresh(categoryId, cents)
      }),

    removeCategory: (uid, month, categoryId) =>
      adjust(uid, month, categoryId, (c) => {
        if (!c) throw new Error('Category not in month')
        if (c.spentAmount > 0 || (c.installmentsAmount ?? 0) > 0) throw new CategoryHasSpendingError()
        return null
      }),

    async deleteMonth(uid, month) {
      const approved = await getDocs(query(
        collection(db, userPath(uid, 'expenses')), where('monthKey', '==', month), where('status', '==', 'APPROVED'), limit(1),
      ))
      const cats = await getDocs(catsCol(uid, month))
      await runTransaction(db, async (tx) => {
        const m = await tx.get(monthRef(uid, month))
        if (!m.exists()) return
        if (!canDeleteMonth(m.data() as MonthlyBudget, !approved.empty)) throw new MonthHasSpendingError()
        cats.docs.forEach((d) => tx.delete(d.ref))
        tx.delete(monthRef(uid, month))
      })
    },
  }
}
