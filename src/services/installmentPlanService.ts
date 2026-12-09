import type { InstallmentPlan } from '@shared/types'

export type InstallmentPlanItem = InstallmentPlan & { id: string }
export type InstallmentPlanPatch = Partial<Omit<InstallmentPlan, 'createdAt'>>

export interface InstallmentPlanService {
  subscribe(uid: string, cardId: string, onData: (items: InstallmentPlanItem[]) => void, onError: (e: unknown) => void): () => void
  create(uid: string, cardId: string, plan: Omit<InstallmentPlan, 'createdAt'>): Promise<string>
  update(uid: string, cardId: string, planId: string, patch: InstallmentPlanPatch): Promise<void>
  archive(uid: string, cardId: string, planId: string): Promise<void>
}

export interface InstallmentProcessingService {
  process(uid: string, cardId: string, monthKey: string): Promise<void>
}
