import { normalizeExtraction, receiptJsonSchema } from '../../shared/receipt'
import type { Expense } from '../../shared/types'
import type { ReceiptExtractor } from './receiptExtractor'

export type FnCode = 'unauthenticated' | 'invalid-argument' | 'not-found' | 'failed-precondition' | 'internal'

export class ReceiptFnError extends Error {
  constructor(readonly code: FnCode, readonly reason?: 'UNREADABLE' | 'NOT_DRAFT') {
    super(reason ?? code)
  }
}

export type ExistingExpense = (Partial<Expense> & { status: Expense['status'] }) | null
export type DraftWrite = { mode: 'create' | 'update'; data: Record<string, unknown> }

export interface ExtractDeps {
  now: () => unknown
  storage: { read(path: string): Promise<Uint8Array | null> }
  categories: { listActive(uid: string): Promise<{ id: string; name: string }[]> }
  expenses: { upsert(uid: string, id: string, fn: (existing: ExistingExpense) => DraftWrite): Promise<void> }
  extractor: ReceiptExtractor
}

export interface ExtractResponse {
  expenseId: string
  merchant: string
  totalAmount: number
}

const MIME = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/
const ID = /^[A-Za-z0-9_-]{1,128}$/

export async function handleExtractReceipt(
  deps: ExtractDeps,
  uid: string | null,
  data: unknown,
): Promise<ExtractResponse> {
  if (!uid) throw new ReceiptFnError('unauthenticated')
  const { receiptId, mimeType } = (data ?? {}) as { receiptId?: unknown; mimeType?: unknown }
  if (typeof receiptId !== 'string' || !ID.test(receiptId) || typeof mimeType !== 'string' || !MIME.test(mimeType)) {
    throw new ReceiptFnError('invalid-argument')
  }
  const path = `users/${uid}/receipts/${receiptId}`
  const bytes = await deps.storage.read(path)
  if (!bytes) throw new ReceiptFnError('not-found')

  const categories = await deps.categories.listActive(uid)
  let raw
  try {
    raw = await deps.extractor.extract({ bytes, mimeType, categories, schema: receiptJsonSchema })
  } catch {
    throw new ReceiptFnError('internal')
  }
  const result = normalizeExtraction(raw, categories.map((c) => c.id))
  if (!result.ok) throw new ReceiptFnError('failed-precondition', 'UNREADABLE')
  const d = result.value
  const ai = { merchant: d.merchant, date: d.date, monthKey: d.monthKey, items: d.items, totalAmount: d.totalAmount }

  await deps.expenses.upsert(uid, receiptId, (existing) => {
    if (!existing) {
      return {
        mode: 'create',
        data: {
          ...ai, status: 'DRAFT', source: 'AI', receiptImageUrl: path, paymentMethod: null,
          creditCardId: null, approvedAt: null, createdAt: deps.now(), updatedAt: deps.now(),
        },
      }
    }
    if (existing.status !== 'DRAFT') throw new ReceiptFnError('failed-precondition', 'NOT_DRAFT')
    return { mode: 'update', data: { ...ai, updatedAt: deps.now() } }
  })
  return { expenseId: receiptId, merchant: d.merchant, totalAmount: d.totalAmount }
}
