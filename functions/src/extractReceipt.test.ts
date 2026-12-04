import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleExtractReceipt, ReceiptFnError, type ExtractDeps } from './extractReceipt'
import { receiptJsonSchema } from '../../shared/receipt'

const NOW = 'NOW'
const good = {
  readable: true, merchant: 'Walmart', date: '2026-11-30', total: 19.99,
  items: [
    { description: 'Milk', quantity: 1, unitAmount: 12.5, amount: 12.5, categoryId: 'groc', aiConfidence: 0.9 },
    { description: 'Bread', quantity: 1, unitAmount: 7.49, amount: 7.49, categoryId: 'ghost', aiConfidence: 0.8 },
  ],
}
let docs: Map<string, Record<string, unknown>>
let deps: ExtractDeps & { extractor: { extract: ReturnType<typeof vi.fn> } }
const bytes = new Uint8Array([1, 2, 3])
const run = (uid: string | null = 'u1', data: unknown = { receiptId: 'r1', mimeType: 'image/png' }) =>
  handleExtractReceipt(deps, uid, data)
const code = async (p: Promise<unknown>) => p.then(() => null, (e: ReceiptFnError) => ({ code: e.code, reason: e.reason }))

beforeEach(() => {
  docs = new Map()
  deps = {
    now: () => NOW,
    storage: { read: vi.fn(async (p: string) => (p === 'users/u1/receipts/r1' ? bytes : null)) },
    categories: { listActive: vi.fn(async () => [{ id: 'groc', name: 'Groceries' }, { id: 'trans', name: 'Transport' }]) },
    expenses: {
      upsert: async (uid, id, fn) => {
        const key = `${uid}/${id}`
        const w = fn((docs.get(key) as never) ?? null)
        docs.set(key, w.mode === 'create' ? w.data : { ...docs.get(key), ...w.data })
      },
    },
    extractor: { extract: vi.fn(async () => good) },
  }
})

describe('handleExtractReceipt errors', () => {
  it('rejects unauthenticated callers', async () => {
    expect(await code(run(null))).toEqual({ code: 'unauthenticated', reason: undefined })
    expect(docs.size).toBe(0)
  })
  it('rejects bad arguments', async () => {
    expect((await code(run('u1', {})))?.code).toBe('invalid-argument')
    expect((await code(run('u1', { receiptId: '../x', mimeType: 'image/png' })))?.code).toBe('invalid-argument')
    expect((await code(run('u1', { receiptId: 'r1', mimeType: 'text/plain' })))?.code).toBe('invalid-argument')
  })
  it('returns not-found for a receipt that is not under the caller path', async () => {
    expect((await code(run('u2')))?.code).toBe('not-found')
    expect(deps.storage.read).toHaveBeenCalledWith('users/u2/receipts/r1')
    expect(docs.size).toBe(0)
  })
  it('maps extractor failures to internal and writes nothing', async () => {
    deps.extractor.extract.mockRejectedValue(new Error('vertex down'))
    expect((await code(run()))?.code).toBe('internal')
    expect(docs.size).toBe(0)
  })
  it('maps unreadable output to failed-precondition UNREADABLE and writes nothing', async () => {
    deps.extractor.extract.mockResolvedValue({ readable: false })
    expect(await code(run())).toEqual({ code: 'failed-precondition', reason: 'UNREADABLE' })
    expect(docs.size).toBe(0)
  })
})

describe('handleExtractReceipt request construction', () => {
  it('sends bytes, mime type, only active categories and the schema', async () => {
    await run()
    expect(deps.extractor.extract).toHaveBeenCalledWith({
      bytes, mimeType: 'image/png',
      categories: [{ id: 'groc', name: 'Groceries' }, { id: 'trans', name: 'Transport' }],
      schema: receiptJsonSchema,
    })
  })
})

describe('handleExtractReceipt persistence', () => {
  it('creates a DRAFT with source AI and expenseId = receiptId', async () => {
    const res = await run()
    expect(res).toEqual({ expenseId: 'r1', merchant: 'Walmart', totalAmount: 1999 })
    const d = docs.get('u1/r1')!
    expect(d).toMatchObject({
      status: 'DRAFT', source: 'AI', merchant: 'Walmart', date: '2026-11-30', monthKey: '2026-11',
      receiptImageUrl: 'users/u1/receipts/r1', paymentMethod: null, creditCardId: null, approvedAt: null,
      totalAmount: 1999, createdAt: NOW,
    })
    const items = d.items as { amount: number; categoryId: string | null }[]
    expect(items.map((i) => i.amount)).toEqual([1250, 749])
    expect(items.map((i) => i.categoryId)).toEqual(['groc', null])
  })

  it('replaces only AI fields on an existing DRAFT and keeps createdAt', async () => {
    docs.set('u1/r1', { status: 'DRAFT', source: 'AI', createdAt: 'OLD', paymentMethod: 'CASH', merchant: 'Old', items: [1, 2, 3] })
    deps.extractor.extract.mockResolvedValue({ ...good, items: [good.items[0]] })
    await run()
    const d = docs.get('u1/r1')!
    expect(d.createdAt).toBe('OLD')
    expect(d.paymentMethod).toBe('CASH')
    expect(d.merchant).toBe('Walmart')
    expect(d.items).toHaveLength(1)
    expect(d.totalAmount).toBe(1250)
    expect(d.updatedAt).toBe(NOW)
  })

  it('refuses to overwrite a non-DRAFT expense', async () => {
    docs.set('u1/r1', { status: 'APPROVED', merchant: 'Old', items: [] })
    expect(await code(run())).toEqual({ code: 'failed-precondition', reason: 'NOT_DRAFT' })
    expect(docs.get('u1/r1')!.merchant).toBe('Old')
  })
})
