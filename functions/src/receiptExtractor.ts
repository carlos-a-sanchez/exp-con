import type { RawExtraction, receiptJsonSchema } from '../../shared/receipt'

export interface ExtractRequest {
  bytes: Uint8Array
  mimeType: string
  categories: { id: string; name: string }[]
  schema: typeof receiptJsonSchema
}

export interface ReceiptExtractor {
  extract(req: ExtractRequest): Promise<RawExtraction>
}
