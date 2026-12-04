import type { ExpenseItem } from './types'

export interface RawItem {
  description?: string
  quantity?: number
  unitAmount?: number | string
  amount?: number | string
  categoryId?: string | null
  aiConfidence?: number
}

export interface RawExtraction {
  readable?: boolean
  merchant?: string
  date?: string
  total?: number | string
  items?: RawItem[]
}

export interface ExtractedDraft {
  merchant: string
  date: string
  monthKey: string
  totalAmount: number
  items: ExpenseItem[]
}

export type NormalizeResult = { ok: true; value: ExtractedDraft } | { ok: false; reason: 'UNREADABLE' }

const MAX_CENTS = 9_999_999_999
const AMOUNT = /^(\d+)(?:\.(\d{1,2}))?$/

export function amountToCents(v: unknown): number | null {
  if (typeof v === 'number' && !Number.isFinite(v)) return null
  if (typeof v !== 'number' && typeof v !== 'string') return null
  const m = AMOUNT.exec(String(v).trim())
  if (!m) return null
  const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(cents) && cents <= MAX_CENTS ? cents : null
}

function validDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

const clamp01 = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)
const UNREADABLE = { ok: false, reason: 'UNREADABLE' } as const

export function normalizeExtraction(
  raw: RawExtraction,
  activeCategoryIds: string[],
  newId: () => string = () => crypto.randomUUID(),
): NormalizeResult {
  const merchant = typeof raw?.merchant === 'string' ? raw.merchant.trim() : ''
  if (!raw || raw.readable === false || !merchant || !validDate(raw.date)) return UNREADABLE
  if (!Array.isArray(raw.items) || raw.items.length === 0) return UNREADABLE
  const active = new Set(activeCategoryIds)
  const items: ExpenseItem[] = []
  for (const it of raw.items) {
    const amount = amountToCents(it?.amount)
    const description = typeof it?.description === 'string' ? it.description.trim() : ''
    if (amount === null || !description) return UNREADABLE
    const unit = it.unitAmount === undefined ? amount : amountToCents(it.unitAmount)
    if (unit === null) return UNREADABLE
    const quantity = typeof it.quantity === 'number' && Number.isFinite(it.quantity) && it.quantity > 0 ? it.quantity : 1
    items.push({
      itemId: newId(), description, quantity, unitAmount: unit, amount,
      categoryId: typeof it.categoryId === 'string' && active.has(it.categoryId) ? it.categoryId : null,
      aiConfidence: clamp01(it.aiConfidence),
    })
  }
  const totalAmount = items.reduce((s, i) => s + i.amount, 0)
  return { ok: true, value: { merchant, date: raw.date, monthKey: raw.date.slice(0, 7), totalAmount, items } }
}

export const receiptJsonSchema = {
  type: 'object',
  properties: {
    readable: { type: 'boolean', description: 'false when the image is not a legible receipt' },
    merchant: { type: 'string' },
    date: { type: 'string', description: 'Purchase date as YYYY-MM-DD' },
    total: { type: 'number', description: 'Receipt total in currency units' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          quantity: { type: 'number' },
          unitAmount: { type: 'number', description: 'Unit price in currency units' },
          amount: { type: 'number', description: 'Line total in currency units' },
          categoryId: { type: ['string', 'null'], description: 'Id from the provided categories, or null' },
          aiConfidence: { type: 'number', description: 'Confidence 0 to 1' },
        },
        required: ['description', 'quantity', 'unitAmount', 'amount', 'categoryId', 'aiConfidence'],
      },
    },
  },
  required: ['readable', 'merchant', 'date', 'items'],
} as const
