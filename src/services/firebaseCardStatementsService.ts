import { doc, onSnapshot, type Firestore } from 'firebase/firestore'
import type { MonthlyStatement } from '@shared/types'
import { userPath } from '@/services/paths'
import type { CardStatements, CardStatementsService } from '@/services/cardStatementsService'

export function createFirebaseCardStatementsService(db: Firestore): CardStatementsService {
  return {
    subscribe(uid, cardIds, monthKey, onData, onError) {
      const current: CardStatements = {}
      const unsubs = cardIds.map((id) =>
        onSnapshot(
          doc(db, userPath(uid, 'creditCards', id, 'monthlyStatements', monthKey)),
          (snap) => { current[id] = snap.exists() ? (snap.data() as MonthlyStatement) : null; onData({ ...current }) },
          onError,
        ))
      return () => unsubs.forEach((u) => u())
    },
  }
}
