import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where, type Firestore } from 'firebase/firestore'
import type { InstallmentPlan } from '@shared/types'
import { userPath } from '@/services/paths'
import type { InstallmentPlanItem, InstallmentPlanService } from '@/services/installmentPlanService'

export function createFirebaseInstallmentPlanService(db: Firestore): InstallmentPlanService {
  const col = (uid: string, cardId: string) => collection(db, userPath(uid, 'creditCards', cardId, 'installmentPlans'))
  const ref = (uid: string, cardId: string, id: string) => doc(db, userPath(uid, 'creditCards', cardId, 'installmentPlans', id))

  return {
    subscribe: (uid, cardId, onData, onError) =>
      onSnapshot(
        query(col(uid, cardId), where('active', '==', true)),
        (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as InstallmentPlan) }) as InstallmentPlanItem)),
        onError,
      ),
    create: async (uid, cardId, plan) => (await addDoc(col(uid, cardId), { ...plan, createdAt: serverTimestamp() })).id,
    update: (uid, cardId, id, patch) => updateDoc(ref(uid, cardId, id), { ...patch }),
    archive: (uid, cardId, id) => updateDoc(ref(uid, cardId, id), { active: false }),
  }
}
