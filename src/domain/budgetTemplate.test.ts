import { describe, expect, it } from 'vitest'
import { templateTotal, validateTemplateName, validateTemplateRows } from './budgetTemplate'

const t = (id: string, name: string) => ({ id, name })

describe('validateTemplateName', () => {
  it('requires a non-empty trimmed name', () => {
    expect(validateTemplateName('', [])).toMatch(/required/i)
    expect(validateTemplateName('   ', [])).toMatch(/required/i)
    expect(validateTemplateName('  Holiday  ', [])).toBeNull()
  })
  it('rejects case-insensitive duplicates after trimming', () => {
    expect(validateTemplateName(' standard ', [t('1', 'Standard')])).toMatch(/already exists/i)
  })
  it('ignores itself on rename', () => {
    expect(validateTemplateName('STANDARD', [t('1', 'Standard')], '1')).toBeNull()
  })
})

describe('validateTemplateRows', () => {
  it('requires at least one row', () => {
    expect(validateTemplateRows([])).toMatch(/at least one/i)
  })
  it('rejects duplicate categories', () => {
    expect(validateTemplateRows([{ categoryId: 'a', defaultAmount: 1 }, { categoryId: 'a', defaultAmount: 2 }])).toMatch(/once/i)
  })
  it.each([-1, 1.5, 10_000_000_000, NaN])('rejects amount %s', (defaultAmount) => {
    expect(validateTemplateRows([{ categoryId: 'a', defaultAmount }])).toMatch(/amount/i)
  })
  it('accepts valid rows including zero', () => {
    expect(validateTemplateRows([{ categoryId: 'a', defaultAmount: 0 }, { categoryId: 'b', defaultAmount: 9_999_999_999 }])).toBeNull()
  })
})

describe('templateTotal', () => {
  it('sums cents exactly', () => {
    expect(templateTotal([{ categoryId: 'a', defaultAmount: 10 }, { categoryId: 'b', defaultAmount: 20 }])).toBe(30)
  })
})
