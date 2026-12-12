import type { RawExtraction } from '../../shared/receipt'
import type { ReceiptExtractor } from './receiptExtractor'

export const GEMINI_MODEL = 'gemini-3.5-flash'
export const GEMINI_LOCATION = 'global'

export interface GenAiClient {
  models: { generateContent(args: any): Promise<{ text?: string }> }
}

const prompt = (categories: { id: string; name: string }[]) =>
  'Extract the purchase from this receipt. Set readable=false if it is not a legible receipt. ' +
  'Amounts are decimal numbers in the receipt currency. Date is YYYY-MM-DD; if no date is visible on the receipt, use today: ' +
  new Date().toISOString().slice(0, 10) + '. ' +
  'Assign each item a categoryId taken only from this list, or null when none fits: ' +
  JSON.stringify(categories)

export function createGeminiExtractor(client: GenAiClient, model = GEMINI_MODEL): ReceiptExtractor {
  return {
    async extract({ bytes, mimeType, categories, schema }) {
      const res = await client.models.generateContent({
        model,
        contents: [{
          role: 'user',
          parts: [
            { inlineData: { data: Buffer.from(bytes).toString('base64'), mimeType } },
            { text: prompt(categories) },
          ],
        }],
        config: { responseMimeType: 'application/json', responseJsonSchema: schema },
      })
      try {
        return JSON.parse(res.text ?? '') as RawExtraction
      } catch {
        return { readable: false }
      }
    },
  }
}
