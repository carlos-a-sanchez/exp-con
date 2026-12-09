import { describe, expect, it } from 'vitest'
import { availability, burnPercent, percentSpent, defaultMonth, summarize } from './dashboard'

describe('burnPercent', () => {
  it.each([[7550, 10000, 75], [15000, 10000, 100], [0, 10000, 0], [500, 0, 100], [0, 0, 0]])(
    'spent %i of %i is %i', (spent, allocated, pct) => expect(burnPercent(spent, allocated)).toBe(pct))
})

describe('availability', () => {
  it('is Available for a positive remainder', () => expect(availability(10000, 2500)).toEqual({ label: 'Available', cents: 7500 }))
  it('is Available 0 when exactly spent', () => expect(availability(10000, 10000)).toEqual({ label: 'Available', cents: 0 }))
  it('is Overspent with the absolute amount', () => expect(availability(10000, 12550)).toEqual({ label: 'Overspent', cents: 2550 }))
})

describe('summarize', () => {
  it('within budget', () =>
    expect(summarize({ totalAllocated: 200000, totalSpent: 50000 })).toEqual({
      allocated: 200000, spent: 50000, availability: { label: 'Available', cents: 150000 }, flag: 'GREEN',
    }))
  it('overspent', () =>
    expect(summarize({ totalAllocated: 200000, totalSpent: 250050 })).toMatchObject({
      availability: { label: 'Overspent', cents: 50050 }, flag: 'RED',
    }))
  it('zero total allocation is GREEN', () =>
    expect(summarize({ totalAllocated: 0, totalSpent: 0 })).toMatchObject({ flag: 'GREEN', availability: { label: 'Available', cents: 0 } }))
})

describe('defaultMonth', () => {
  const now = new Date(2026, 11, 6)
  it('picks the current month when present', () => expect(defaultMonth(['2026-10', '2026-12', '2026-11'], now)).toBe('2026-12'))
  it('falls back to the latest', () => expect(defaultMonth(['2026-10', '2026-11'], now)).toBe('2026-11'))
  it('returns null when empty', () => expect(defaultMonth([], now)).toBeNull())
})

describe('percentSpent', () => {
  it.each([[0, 10000, 0], [937_50, 4000_00, 23], [10000, 10000, 100], [15000, 10000, 150], [1, 0, 100], [0, 0, 0]])(
    'spent %i of %i is %i%%', (spent, allocated, pct) => expect(percentSpent(spent, allocated)).toBe(pct))
})
