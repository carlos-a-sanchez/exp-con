import type { ReceiptExtractor } from './receiptExtractor'

export const fakeReceiptExtractor: ReceiptExtractor = {
  async extract({ bytes, categories }) {
    if (Buffer.from(bytes).toString().startsWith('UNREADABLE')) return { readable: false }
    const categoryId = categories[0]?.id ?? null
    return {
      readable: true, merchant: 'Fake Market', date: '2026-11-30', total: 19.99,
      items: [
        { description: 'Milk', quantity: 1, unitAmount: 12.5, amount: 12.5, categoryId, aiConfidence: 0.9 },
        { description: 'Bread', quantity: 1, unitAmount: 7.49, amount: 7.49, categoryId, aiConfidence: 0.8 },
      ],
    }
  },
}
