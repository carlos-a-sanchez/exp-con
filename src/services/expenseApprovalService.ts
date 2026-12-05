export { ApprovalError } from '@/domain/approval'
export type { ApprovalErrorCode } from '@/domain/approval'

export interface ExpenseApprovalService {
  approve(uid: string, expenseId: string): Promise<void>
}
