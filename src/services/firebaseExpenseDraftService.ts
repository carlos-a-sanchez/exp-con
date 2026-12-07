import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where, type Firestore } from 'firebase/firestore'
import { getDownloadURL, ref as storageRef, type FirebaseStorage } from 'firebase/storage'
import type { Expense } from '@shared/types'
import { userPath } from '@/services/paths'
import type { DraftItem, ExpenseDraftService } from '@/services/expenseDraftService'

export function createFirebaseExpenseDraftService(db: Firestore, storage: FirebaseStorage): ExpenseDraftService {
  const col = (uid: string) => collection(db, userPath(uid, 'expenses'))
  return {
    subscribeDrafts: (uid, onData, onError) =>
      onSnapshot(
        query(col(uid), where('status', '==', 'DRAFT')),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Expense) }) as DraftItem)),
        onError,
      ),
    subscribeDraft: (uid, id, onData, onError) =>
      onSnapshot(
        doc(db, userPath(uid, 'expenses', id)),
        (snap) => onData(snap.exists() ? ({ id: snap.id, ...(snap.data() as Expense) } as DraftItem) : null),
        onError,
      ),
    createManual: async (uid, draft) => (await addDoc(col(uid), { ...draft, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })).id,
    save: (uid, id, patch) => updateDoc(doc(db, userPath(uid, 'expenses', id)), { ...patch, updatedAt: serverTimestamp() }),
    delete: (uid, id) => deleteDoc(doc(db, userPath(uid, 'expenses', id))),
    getImageUrl: (path) => getDownloadURL(storageRef(storage, path)),
  }
}
