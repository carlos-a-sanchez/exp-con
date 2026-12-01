import {
  addDoc, collection, doc, onSnapshot, serverTimestamp, updateDoc, type Firestore,
} from 'firebase/firestore'
import type { Category } from '@shared/types'
import { userPath } from '@/services/paths'
import type { CategoryItem, CategoryService } from '@/services/categoryService'

export function createFirebaseCategoryService(db: Firestore): CategoryService {
  const col = (uid: string) => collection(db, userPath(uid, 'categories'))
  const ref = (uid: string, id: string) => doc(db, userPath(uid, 'categories', id))

  return {
    subscribe: (uid, onData, onError) =>
      onSnapshot(
        col(uid),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Category) }) as CategoryItem)),
        onError,
      ),
    create: async (uid, input) =>
      (await addDoc(col(uid), { ...input, active: true, createdAt: serverTimestamp() })).id,
    update: (uid, id, patch) => updateDoc(ref(uid, id), patch),
    deactivate: (uid, id) => updateDoc(ref(uid, id), { active: false }),
  }
}
