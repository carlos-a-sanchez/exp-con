import type { InstallmentPaymentInput } from '@/domain/installmentPayment'

export type InstallmentPaymentRequest = InstallmentPaymentInput & { cardId: string }

export interface InstallmentPaymentService {
  pay(uid: string, request: InstallmentPaymentRequest): Promise<string>
}
