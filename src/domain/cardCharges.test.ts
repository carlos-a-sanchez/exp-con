import { describe, expect, it } from 'vitest'
import type { Expense } from '@shared/types'
import { chargesTotal, sortCharges } from './cardCharges'

const e = (id: string, date: string, totalAmount: number) => ({ id, date, totalAmount }) as Expense & { id: string }

describe('cardCharges', () => {
  it('sums receipt totals exactly in cents', () => {
    expect(chargesTotal([e('a', '2026-12-01', 1010), e('b', '2026-12-02', 749)])).toBe(1759)
    expect(chargesTotal([])).toBe(0)
  })
  it('sorts newest date first without mutating the input', () => {
    const input = [e('a', '2026-12-01', 1), e('b', '2026-12-09', 1)]
    expect(sortCharges(input).map((x) => x.id)).toEqual(['b', 'a'])
    expect(input.map((x) => x.id)).toEqual(['a', 'b'])
  })
})
