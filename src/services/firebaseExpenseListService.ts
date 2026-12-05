import { collection, onSnapshot, type Firestore } from 'firebase/firestore'
import type { Expense } from '@shared/types'
import { userPath } from '@/services/paths'
import type { ExpenseListItem, ExpenseListService } from '@/services/expenseListService'

export function createFirebaseExpenseListService(db: Firestore): ExpenseListService {
  return {
    subscribe: (uid, onData, onError) =>
      onSnapshot(
        collection(db, userPath(uid, 'expenses')),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Expense) }) as ExpenseListItem)),
        onError,
      ),
  }
}
