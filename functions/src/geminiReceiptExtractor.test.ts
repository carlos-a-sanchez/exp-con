import { describe, expect, it, vi } from 'vitest'
import { createGeminiExtractor, GEMINI_MODEL } from './geminiReceiptExtractor'
import { receiptJsonSchema } from '../../shared/receipt'

const req = { bytes: new Uint8Array([1, 2, 3]), mimeType: 'image/png', categories: [{ id: 'g', name: 'Groceries' }], schema: receiptJsonSchema }
const client = (text: string | undefined) => ({ models: { generateContent: vi.fn(async () => ({ text })) } })

describe('createGeminiExtractor', () => {
  it('sends the image part, categories prompt and JSON schema', async () => {
    const c = client('{"readable":true,"merchant":"A","date":"2026-01-01","items":[]}')
    const out = await createGeminiExtractor(c).extract(req)
    expect(out.merchant).toBe('A')
    const arg = c.models.generateContent.mock.calls[0][0] as any
    expect(arg.model).toBe(GEMINI_MODEL)
    const parts = arg.contents[0].parts
    expect(parts[0].inlineData).toEqual({ data: Buffer.from([1, 2, 3]).toString('base64'), mimeType: 'image/png' })
    expect(parts.map((p: any) => p.text ?? '').join(' ')).toContain('"g"')
    expect(arg.config.responseMimeType).toBe('application/json')
    expect(arg.config.responseJsonSchema).toBe(receiptJsonSchema)
  })
  it('treats non-JSON output as unreadable', async () => {
    expect(await createGeminiExtractor(client('not json')).extract(req)).toEqual({ readable: false })
    expect(await createGeminiExtractor(client(undefined)).extract(req)).toEqual({ readable: false })
  })
  it('propagates client failures', async () => {
    const c = { models: { generateContent: vi.fn(async () => { throw new Error('down') }) } }
    await expect(createGeminiExtractor(c).extract(req)).rejects.toThrow('down')
  })
})
