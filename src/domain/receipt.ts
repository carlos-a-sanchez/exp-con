export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024
export const RECEIPT_ACCEPT = 'image/*,application/pdf'

export function validateReceiptFile(file: { type: string; size: number }): string | null {
  if (!file.type.startsWith('image/') && file.type !== 'application/pdf') return 'Please choose an image or PDF file.'
  if (file.size > MAX_RECEIPT_BYTES) return 'The file is too large. The limit is 10 MB.'
  return null
}
