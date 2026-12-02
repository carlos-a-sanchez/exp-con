import { describe, expect, it } from 'vitest'
import { MAX_CENTS, formatCents, parseCents, sumCents } from './money'

describe('parseCents', () => {
  it.each([['1250.50', 125050], ['0.1', 10], ['5', 500], ['0', 0], [' 0.10 ', 10], ['.5', 50], ['5.', 500]])(
    'converts %s to %i', (text, cents) => expect(parseCents(text)).toBe(cents))

  it.each(['', '  ', '-1', '1.234', 'abc', '1,000', '1e3', '1.2.3', '9999999999.99'])(
    'rejects %j', (text) => expect(parseCents(text)).toBeNull())

  it('accepts the maximum and rejects above it', () => {
    expect(parseCents('99999999.99')).toBe(MAX_CENTS)
    expect(parseCents('100000000.00')).toBeNull()
  })
})

describe('formatCents', () => {
  it('formats with thousands separators and two decimals', () => {
    expect(formatCents(450050)).toBe('4,500.50')
    expect(formatCents(5)).toBe('0.05')
    expect(formatCents(0)).toBe('0.00')
    expect(formatCents(123456789)).toBe('1,234,567.89')
  })
  it('can omit separators for form editing', () => {
    expect(formatCents(125050, false)).toBe('1250.50')
  })
})

describe('sumCents', () => {
  it('sums exactly', () => {
    expect(sumCents([parseCents('0.10')!, parseCents('0.20')!])).toBe(30)
    expect(formatCents(sumCents([10, 20]))).toBe('0.30')
    expect(sumCents([])).toBe(0)
  })
})
