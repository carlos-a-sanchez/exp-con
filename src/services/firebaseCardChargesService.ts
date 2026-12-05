import { collection, onSnapshot, query, where, type Firestore } from 'firebase/firestore'
import type { Expense } from '@shared/types'
import { userPath } from '@/services/paths'
import type { CardCharge, CardChargesService } from '@/services/cardChargesService'

export function createFirebaseCardChargesService(db: Firestore): CardChargesService {
  return {
    subscribe: (uid, cardId, monthKey, onData, onError) =>
      onSnapshot(
        query(
          collection(db, userPath(uid, 'expenses')),
          where('status', '==', 'APPROVED'),
          where('creditCardId', '==', cardId),
          where('monthKey', '==', monthKey),
        ),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Expense) }) as CardCharge)),
        onError,
      ),
  }
}
