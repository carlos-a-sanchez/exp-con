import { describe, expect, it } from 'vitest'
import type { Expense } from '@shared/types'
import { DEFAULT_FILTERS, filterExpenses, monthOptions, sortExpenses, totalOf } from './expenseList'

const e = (id: string, over: Partial<Expense> = {}): Expense & { id: string } => ({
  id, status: 'APPROVED', source: 'AI', merchant: id, date: '2026-12-01', monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CASH', creditCardId: null, totalAmount: 100, items: [], createdAt: { seconds: 1, nanoseconds: 0 }, approvedAt: null, ...over,
})

describe('sortExpenses', () => {
  it('orders by date desc then createdAt desc', () => {
    const list = [
      e('a', { date: '2026-12-03' }),
      e('b', { date: '2026-12-05', createdAt: { seconds: 1, nanoseconds: 0 } }),
      e('c', { date: '2026-12-05', createdAt: { seconds: 9, nanoseconds: 0 } }),
    ]
    expect(sortExpenses(list).map((x) => x.id)).toEqual(['c', 'b', 'a'])
  })

  it('does not mutate and treats a missing createdAt as newest within the date', () => {
    const list = [e('a', { createdAt: { seconds: 5, nanoseconds: 0 } }), e('b', { createdAt: null })]
    expect(sortExpenses(list).map((x) => x.id)).toEqual(['b', 'a'])
    expect(list.map((x) => x.id)).toEqual(['a', 'b'])
  })
})

describe('filterExpenses', () => {
  const list = [
    e('ap', { status: 'APPROVED' }),
    e('dr', { status: 'DRAFT', source: 'MANUAL' }),
    e('nov', { monthKey: '2026-11', date: '2026-11-02' }),
    e('card', { paymentMethod: 'CREDIT_CARD', creditCardId: 'k1', source: 'MANUAL' }),
  ]
  const ids = (f: Partial<typeof DEFAULT_FILTERS>) => filterExpenses(list, { ...DEFAULT_FILTERS, ...f }).map((x) => x.id)

  it('defaults to approved only, all months', () => {
    expect(DEFAULT_FILTERS).toEqual({ status: 'APPROVED', month: null, paymentMethod: null, source: null })
    expect(ids({})).toEqual(['ap', 'nov', 'card'])
  })
  it('filters draft and all', () => {
    expect(ids({ status: 'DRAFT' })).toEqual(['dr'])
    expect(ids({ status: 'ALL' })).toEqual(['ap', 'dr', 'nov', 'card'])
  })
  it('filters by month', () => expect(ids({ status: 'ALL', month: '2026-11' })).toEqual(['nov']))
  it('combines payment method and source', () => {
    expect(ids({ status: 'ALL', paymentMethod: 'CREDIT_CARD', source: 'MANUAL' })).toEqual(['card'])
    expect(ids({ status: 'ALL', paymentMethod: 'CREDIT_CARD', source: 'AI' })).toEqual([])
  })
})

describe('totalOf / monthOptions', () => {
  it('sums integer cents exactly', () => {
    expect(totalOf([e('a', { totalAmount: 1010 }), e('b', { totalAmount: 2020 })])).toBe(3030)
    expect(totalOf([])).toBe(0)
  })
  it('lists distinct months newest first', () => {
    expect(monthOptions([e('a', { monthKey: '2026-11' }), e('b'), e('c', { monthKey: '2026-11' })])).toEqual(['2026-12', '2026-11'])
  })
})
