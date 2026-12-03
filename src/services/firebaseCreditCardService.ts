import {
  addDoc, collection, doc, onSnapshot, serverTimestamp, updateDoc, type Firestore,
} from 'firebase/firestore'
import type { CreditCard } from '@shared/types'
import { userPath } from '@/services/paths'
import type { CreditCardItem, CreditCardService } from '@/services/creditCardService'

export function createFirebaseCreditCardService(db: Firestore): CreditCardService {
  const col = (uid: string) => collection(db, userPath(uid, 'creditCards'))
  const ref = (uid: string, id: string) => doc(db, userPath(uid, 'creditCards', id))

  return {
    subscribe: (uid, onData, onError) =>
      onSnapshot(
        col(uid),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as CreditCard) }) as CreditCardItem)),
        onError,
      ),
    create: async (uid, input) =>
      (await addDoc(col(uid), { ...input, active: true, createdAt: serverTimestamp() })).id,
    update: (uid, id, input) => updateDoc(ref(uid, id), { ...input }),
    archive: (uid, id) => updateDoc(ref(uid, id), { active: false }),
  }
}
