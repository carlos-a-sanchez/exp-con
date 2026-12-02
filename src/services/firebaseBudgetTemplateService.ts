import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc, type Firestore } from 'firebase/firestore'
import type { BudgetTemplate } from '@shared/types'
import { userPath } from '@/services/paths'
import type { BudgetTemplateItem, BudgetTemplateService } from '@/services/budgetTemplateService'

export function createFirebaseBudgetTemplateService(db: Firestore): BudgetTemplateService {
  const col = (uid: string) => collection(db, userPath(uid, 'budgetTemplates'))
  const ref = (uid: string, id: string) => doc(db, userPath(uid, 'budgetTemplates', id))

  return {
    subscribe: (uid, onData, onError) =>
      onSnapshot(
        col(uid),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as BudgetTemplate) }) as BudgetTemplateItem)),
        onError,
      ),
    create: async (uid, input) => (await addDoc(col(uid), input)).id,
    update: (uid, id, input) => updateDoc(ref(uid, id), { name: input.name, categories: input.categories }),
    remove: (uid, id) => deleteDoc(ref(uid, id)),
  }
}
