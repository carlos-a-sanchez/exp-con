import { describe, expect, it } from 'vitest'
import {
  buildFromClone, buildFromTemplate, buildMonth, canDeleteMonth, isValidMonthKey, ragFlag, recomputeCategory, sortBudgetCategories, validateAllocation,
} from './monthlyBudget'
import type { MonthlyBudgetCategory } from '@shared/types'

describe('isValidMonthKey', () => {
  it.each(['2026-12', '2027-01', '0001-09'])('accepts %s', (k) => expect(isValidMonthKey(k)).toBe(true))
  it.each(['2026-13', '2026-00', '26-1', '2026-1', '2026/12', '', ' 2026-12', '2026-12-01'])('rejects "%s"', (k) =>
    expect(isValidMonthKey(k)).toBe(false))
})

describe('ragFlag', () => {
  it.each([[7499, 'GREEN'], [7500, 'YELLOW'], [9999, 'YELLOW'], [10000, 'RED'], [15000, 'RED']] as const)(
    'spent %i of 10000 is %s', (spent, flag) => expect(ragFlag(spent, 10000)).toBe(flag))
  it('handles zero allocation', () => {
    expect(ragFlag(0, 0)).toBe('GREEN')
    expect(ragFlag(1, 0)).toBe('RED')
  })
})

const cat = (categoryId: string, allocatedAmount: number, spentAmount = 0): MonthlyBudgetCategory =>
  recomputeCategory({ categoryId, allocatedAmount, spentAmount, remainingAmount: 0, flag: 'GREEN' })

describe('buildFromTemplate', () => {
  it('creates one zero-spent category per template row', () => {
    const rows = [{ categoryId: 'rent', defaultAmount: 1500000 }, { categoryId: 'food', defaultAmount: 450050 }]
    const result = buildFromTemplate(rows)
    expect(result).toEqual([
      { categoryId: 'rent', allocatedAmount: 1500000, spentAmount: 0, remainingAmount: 1500000, flag: 'GREEN' },
      { categoryId: 'food', allocatedAmount: 450050, spentAmount: 0, remainingAmount: 450050, flag: 'GREEN' },
    ])
    expect(buildMonth('2026-12', result)).toEqual({ month: '2026-12', totalAllocated: 1950050, totalSpent: 0, statusFlag: 'GREEN' })
  })
})

describe('buildFromClone', () => {
  it('copies allocations and resets spending without touching the source', () => {
    const src = [cat('rent', 1500000, 1500000), cat('food', 450050, 200000)]
    const snapshot = structuredClone(src)
    const result = buildFromClone(src)
    expect(result.map((c) => [c.categoryId, c.allocatedAmount, c.spentAmount, c.remainingAmount, c.flag])).toEqual([
      ['rent', 1500000, 0, 1500000, 'GREEN'], ['food', 450050, 0, 450050, 'GREEN'],
    ])
    expect(buildMonth('2026-12', result).totalSpent).toBe(0)
    expect(src).toEqual(snapshot)
  })
})

describe('recompute', () => {
  it('recalculates remaining and totals exactly', () => {
    const c = recomputeCategory({ ...cat('food', 450050, 100000), allocatedAmount: 500000 })
    expect(c.remainingAmount).toBe(400000)
    const m = buildMonth('2026-12', [c, cat('a', 10), cat('b', 20)])
    expect(m.totalAllocated).toBe(500030)
    expect(m.totalSpent).toBe(100000)
  })
  it('turns RED with negative remaining when over-allocated', () => {
    const c = recomputeCategory({ ...cat('food', 450050, 100000), allocatedAmount: 90000 })
    expect(c.remainingAmount).toBe(-10000)
    expect(c.flag).toBe('RED')
  })
  it('month status derives from totals', () => {
    expect(buildMonth('2026-12', [cat('a', 10000, 7500)]).statusFlag).toBe('YELLOW')
  })
})

describe('validateAllocation', () => {
  it('parses decimal text to cents', () => expect(validateAllocation('5000.00')).toEqual({ cents: 500000 }))
  it.each(['', '-1', 'abc', '1.234', '100000000.00'])('rejects "%s"', (t) =>
    expect(validateAllocation(t)).toEqual({ error: expect.any(String) }))
})

describe('canDeleteMonth', () => {
  const m = (totalSpent: number) => ({ month: '2026-12', totalAllocated: 1950050, totalSpent, statusFlag: 'GREEN' as const })

  it('allows a month with no spending and no approved expenses', () => {
    expect(canDeleteMonth(m(0), false)).toBe(true)
  })

  it('blocks a month with spending', () => {
    expect(canDeleteMonth(m(200000), false)).toBe(false)
  })

  it('blocks a month referenced by approved expenses', () => {
    expect(canDeleteMonth(m(0), true)).toBe(false)
  })
})

describe('sortBudgetCategories', () => {
  const rows = (...ids: string[]) => ids.map((id) => cat(id, 100))
  const order = (ids: string[], names: Record<string, string>) =>
    sortBudgetCategories(rows(...ids), (id) => names[id]).map((c) => c.categoryId)

  it('sorts by name ascending', () =>
    expect(order(['t', 'g', 'd'], { t: 'Transport', g: 'Groceries', d: 'Dining' })).toEqual(['d', 'g', 't']))
  it('ignores case', () => expect(order(['b', 'a'], { a: 'apple', b: 'Banana' })).toEqual(['a', 'b']))
  it('ignores accents and breaks ties by id', () =>
    expect(order(['f', 'z', 'e', 'a'], { f: 'Fruit', z: 'Eggs', e: 'Éclair', a: 'eclair' })).toEqual(['a', 'e', 'z', 'f']))
  it('lists unresolved categories last, ordered by id', () =>
    expect(order(['x', 'b', 'w', 'a'], { a: 'Zebra', b: 'Apple' })).toEqual(['b', 'a', 'w', 'x']))
  it('does not mutate the input', () => {
    const input = rows('b', 'a')
    sortBudgetCategories(input, (id) => id)
    expect(input.map((c) => c.categoryId)).toEqual(['b', 'a'])
  })
})

describe('recomputeCategory with installments', () => {
  const row = (spentAmount: number, installmentsAmount?: number, allocatedAmount = 100000): MonthlyBudgetCategory =>
    recomputeCategory({ categoryId: 'c', allocatedAmount, spentAmount, installmentsAmount, remainingAmount: 0, flag: 'GREEN' })

  it('installments reduce remaining but not spent', () => {
    expect(row(20000, 50000)).toMatchObject({ spentAmount: 20000, remainingAmount: 30000 })
  })
  it('installments push the flag (80% is YELLOW)', () => expect(row(30000, 50000).flag).toBe('YELLOW'))
  it('obligation beyond the allocation is RED', () => expect(row(0, 50000, 40000)).toMatchObject({ remainingAmount: -10000, flag: 'RED' }))
  it('legacy rows without the field behave as zero', () => {
    expect(row(20000)).toMatchObject({ remainingAmount: 80000, flag: 'GREEN' })
    expect(row(20000)).not.toHaveProperty('installmentsAmount', 0)
  })
  it('allocation edit keeps installments', () => {
    const r = recomputeCategory({ ...row(0, 50000), allocatedAmount: 60000 })
    expect(r).toMatchObject({ installmentsAmount: 50000, remainingAmount: 10000 })
  })
})
