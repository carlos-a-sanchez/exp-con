import { describe, expect, it } from 'vitest'
import { amountToCents, normalizeExtraction, receiptJsonSchema, type RawExtraction } from './receipt'

const item = (over: Record<string, unknown> = {}) => ({
  description: 'Milk', quantity: 1, unitAmount: 12.5, amount: 12.5, categoryId: 'groc', aiConfidence: 0.9, ...over,
})
const raw = (over: Partial<Record<keyof RawExtraction, unknown>> = {}) =>
  ({ readable: true, merchant: 'Walmart', date: '2026-11-30', total: 19.99, items: [item(), item({ description: 'Bread', unitAmount: 7.49, amount: 7.49 })], ...over }) as unknown as RawExtraction
const cats = ['groc', 'trans']

describe('amountToCents', () => {
  it('converts decimals to integer cents', () => {
    expect(amountToCents(12.5)).toBe(1250)
    expect(amountToCents('7.49')).toBe(749)
    expect(amountToCents(12.5)! + amountToCents(7.49)!).toBe(1999)
    expect(amountToCents(0.1)).toBe(10)
  })
  it('rejects negative, NaN, infinite and 3-decimal values', () => {
    for (const v of [-1, NaN, Infinity, 1.234, 'abc', '', null, undefined]) expect(amountToCents(v)).toBeNull()
  })
})

describe('normalizeExtraction', () => {
  it('builds items and recomputes the total exactly', () => {
    const r = normalizeExtraction(raw({ total: 999 }), cats)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.items.map((i) => i.amount)).toEqual([1250, 749])
    expect(r.value.totalAmount).toBe(1999)
    expect(r.value.monthKey).toBe('2026-11')
    expect(r.value.merchant).toBe('Walmart')
    expect(r.value.items[0]).toMatchObject({ description: 'Milk', quantity: 1, unitAmount: 1250, categoryId: 'groc', aiConfidence: 0.9 })
    expect(new Set(r.value.items.map((i) => i.itemId)).size).toBe(2)
  })
  it.each([
    ['not readable', { readable: false }],
    ['empty items', { items: [] }],
    ['missing items', { items: undefined }],
    ['negative amount', { items: [item({ amount: -1 })] }],
    ['invalid date', { date: '2025-02-30' }],
    ['malformed date', { date: '30/11/2026' }],
    ['missing merchant', { merchant: '' }],
  ])('fails as UNREADABLE for %s', (_n, over) => {
    expect(normalizeExtraction(raw(over as never), cats)).toEqual({ ok: false, reason: 'UNREADABLE' })
  })
  it('nulls unknown or archived category ids', () => {
    const r = normalizeExtraction(raw({ items: [item({ categoryId: 'does-not-exist' }), item({ categoryId: null })] }), cats)
    expect(r.ok && r.value.items.map((i) => i.categoryId)).toEqual([null, null])
  })
  it('clamps aiConfidence to 0..1 and defaults missing to 0', () => {
    const r = normalizeExtraction(raw({ items: [item({ aiConfidence: 1.4 }), item({ aiConfidence: -0.2 }), item({ aiConfidence: undefined })] }), cats)
    expect(r.ok && r.value.items.map((i) => i.aiConfidence)).toEqual([1, 0, 0])
  })
  it('defaults quantity to 1 when missing', () => {
    const r = normalizeExtraction(raw({ items: [item({ quantity: undefined })] }), cats)
    expect(r.ok && r.value.items[0].quantity).toBe(1)
  })
})

describe('receiptJsonSchema', () => {
  it('requires the fields the draft needs', () => {
    expect(receiptJsonSchema.required).toEqual(expect.arrayContaining(['readable', 'merchant', 'date', 'items']))
    expect(receiptJsonSchema.properties.items.items.required).toEqual(
      expect.arrayContaining(['description', 'quantity', 'unitAmount', 'amount', 'categoryId', 'aiConfidence']))
  })
})
