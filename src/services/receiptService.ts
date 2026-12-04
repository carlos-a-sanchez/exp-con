export interface ExtractionResult {
  expenseId: string
  merchant: string
  totalAmount: number
}

export class ReceiptError extends Error {
  constructor(readonly reason: 'UNREADABLE' | 'OTHER', message?: string) {
    super(message ?? reason)
  }
}

export interface ReceiptService {
  upload(uid: string, receiptId: string, file: File): Promise<void>
  extract(receiptId: string, mimeType: string): Promise<ExtractionResult>
}
