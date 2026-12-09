import { describe, expect, it } from 'vitest'
import type { Expense } from '@shared/types'
import {
  addItem, canApprove, emptyManualDraft, recomputeTotal, removeItem, setDate, setItemAmount, setItemCategory,
  setItemDescription, setPaymentMethod, selectEmptyDrafts, deleteDraftText, validateDraft,
} from './draft'

const base = (): Expense => ({
  status: 'DRAFT', source: 'AI', merchant: 'Store', date: '2026-11-30', monthKey: '2026-11',
  receiptImageUrl: 'users/u/receipts/r', paymentMethod: null, creditCardId: null, totalAmount: 1999,
  items: [
    { itemId: 'a', description: 'Milk', quantity: 1, unitAmount: 1250, amount: 1250, categoryId: null, aiConfidence: 0.9 },
    { itemId: 'b', description: 'Bread', quantity: 1, unitAmount: 749, amount: 749, categoryId: null, aiConfidence: 0.8 },
  ],
  createdAt: null, approvedAt: null,
})
const valid = (): Expense => ({
  ...base(),
  paymentMethod: 'CASH',
  items: base().items.map((i) => ({ ...i, categoryId: 'c1' })),
})
const ids = ['c1']

describe('amounts and totals', () => {
  it('editing an amount updates the total exactly', () => {
    const d = setItemAmount(base(), 'a', '10.10')!
    expect(d.items[0].amount).toBe(1010)
    expect(d.totalAmount).toBe(1759)
  })
  it('0.10 + 0.20 is exactly 30 cents', () => {
    let d = setItemAmount(base(), 'a', '0.10')!
    d = setItemAmount(d, 'b', '0.20')!
    expect(d.totalAmount).toBe(30)
  })
  it.each(['abc', '-3', '1.234', ''])('rejects invalid amount %j', (t) => {
    expect(setItemAmount(base(), 'a', t)).toBeNull()
  })
  it('does not mutate the input', () => {
    const d = base()
    setItemAmount(d, 'a', '1')
    expect(d.items[0].amount).toBe(1250)
  })
  it('recomputeTotal sums items', () => {
    expect(recomputeTotal({ ...base(), totalAmount: 0 }).totalAmount).toBe(1999)
  })
})

describe('items', () => {
  it('sets category and description', () => {
    const d = setItemDescription(setItemCategory(base(), 'a', 'c1'), 'a', 'Whole milk')
    expect(d.items[0].categoryId).toBe('c1')
    expect(d.items[0].description).toBe('Whole milk')
    expect(d.status).toBe('DRAFT')
  })
  it('adds and deletes items with unique ids and exact total', () => {
    let d = addItem(base(), () => 'n1')
    d = setItemAmount(d, 'n1', '5.00')!
    d = removeItem(d, 'a')
    expect(d.items.map((i) => i.itemId)).toEqual(['b', 'n1'])
    expect(d.totalAmount).toBe(749 + 500)
  })
  it('removing all items gives total 0', () => {
    expect(removeItem(removeItem(base(), 'a'), 'b').totalAmount).toBe(0)
  })
})

describe('date and payment', () => {
  it('setDate recomputes monthKey', () => {
    const d = setDate(base(), '2026-12-01')!
    expect(d.date).toBe('2026-12-01')
    expect(d.monthKey).toBe('2026-12')
  })
  it.each(['2026-13-01', 'nope', '2026-02-30'])('rejects invalid date %s', (s) => {
    expect(setDate(base(), s)).toBeNull()
  })
  it('switching away from credit card clears the card', () => {
    let d = setPaymentMethod(base(), 'CREDIT_CARD')
    d = { ...d, creditCardId: 'k1' }
    d = setPaymentMethod(d, 'CASH')
    expect(d.paymentMethod).toBe('CASH')
    expect(d.creditCardId).toBeNull()
  })
})

describe('approval readiness', () => {
  it('valid draft can be approved', () => {
    expect(validateDraft(valid(), ids)).toEqual([])
    expect(canApprove(valid(), ids)).toBe(true)
  })
  it('no items', () => {
    expect(canApprove({ ...valid(), items: [], totalAmount: 0 }, ids)).toBe(false)
  })
  it('uncategorized item', () => {
    expect(canApprove(setItemCategory(valid(), 'a', null), ids)).toBe(false)
  })
  it('archived category counts as uncategorized', () => {
    expect(canApprove(valid(), ['other'])).toBe(false)
  })
  it('item in an installment category blocks approval', () => {
    const issues = validateDraft(valid(), ids, [ids[0]!])
    expect(issues.join(' ')).toMatch(/installment/i)
    expect(canApprove(valid(), ids, [ids[0]!])).toBe(false)
  })
  it('installment categories not used by items do not block', () => {
    expect(canApprove(valid(), ids, ['unused'])).toBe(true)
  })
  it('zero amount', () => {
    expect(canApprove(setItemAmount(valid(), 'a', '0')!, ids)).toBe(false)
  })
  it('no payment method', () => {
    expect(canApprove({ ...valid(), paymentMethod: null }, ids)).toBe(false)
  })
  it('credit card without card', () => {
    expect(canApprove({ ...valid(), paymentMethod: 'CREDIT_CARD' }, ids)).toBe(false)
    expect(canApprove({ ...valid(), paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' }, ids)).toBe(true)
  })
  it('empty merchant or description', () => {
    expect(canApprove({ ...valid(), merchant: ' ' }, ids)).toBe(false)
    expect(canApprove(setItemDescription(valid(), 'a', ' '), ids)).toBe(false)
  })
})

describe('emptyManualDraft', () => {
  it('builds an empty MANUAL draft for today', () => {
    expect(emptyManualDraft('2026-12-05')).toEqual({
      status: 'DRAFT', source: 'MANUAL', merchant: '', date: '2026-12-05', monthKey: '2026-12', receiptImageUrl: null,
      paymentMethod: null, creditCardId: null, totalAmount: 0, items: [], createdAt: null, approvedAt: null,
    })
  })
  it('cannot be approved and totals stay exact in cents', () => {
    let d = emptyManualDraft('2026-12-05')
    expect(canApprove(d, ids)).toBe(false)
    d = addItem(addItem(d, () => 'x'), () => 'y')
    d = setItemAmount(setItemAmount(d, 'x', '0.10')!, 'y', '0.20')!
    expect(d.totalAmount).toBe(30)
  })
})

describe('selectEmptyDrafts', () => {
  const d = (id: string, over: Partial<Expense> = {}) => ({ id, ...base(), ...over })
  it('selects drafts with no items and a blank merchant', () => {
    const all = [
      d('e1', { items: [], merchant: '' }), d('e2', { items: [], merchant: '   ' }),
      d('n1', { items: [], merchant: 'Shop' }), d('n2', { merchant: '' }), d('n3'),
    ]
    expect(selectEmptyDrafts(all).map((x) => x.id)).toEqual(['e1', 'e2'])
  })
  it('returns an empty list when none qualify', () => {
    expect(selectEmptyDrafts([d('n3')])).toEqual([])
  })
})

describe('deleteDraftText', () => {
  it('names the merchant and the total', () => {
    expect(deleteDraftText({ merchant: 'Walmart', totalAmount: 12550 })).toContain('Walmart')
    expect(deleteDraftText({ merchant: 'Walmart', totalAmount: 12550 })).toContain('125.50')
  })
  it('falls back to (No merchant)', () => {
    expect(deleteDraftText({ merchant: '  ', totalAmount: 0 })).toContain('(No merchant)')
  })
})
