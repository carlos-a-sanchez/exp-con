import { describe, expect, it } from 'vitest'
import { isInstallmentCategory, normalizeName, validateCategoryName } from './category'

const cat = (id: string, name: string, active = true) => ({ id, name, active })

describe('normalizeName', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeName('  Rent  ')).toBe('Rent')
  })
})

describe('validateCategoryName', () => {
  const existing = [cat('1', 'Food'), cat('2', 'Old', false)]

  it('accepts a unique name', () => {
    expect(validateCategoryName('Rent', existing)).toBeNull()
  })
  it.each(['', '   '])('rejects empty/whitespace %j', (n) => {
    expect(validateCategoryName(n, existing)).toMatch(/required/i)
  })
  it('rejects a case-insensitive duplicate of an active category', () => {
    expect(validateCategoryName('  fOOd ', existing)).toMatch(/already exists/i)
  })
  it('ignores the category being renamed', () => {
    expect(validateCategoryName('food', existing, '1')).toBeNull()
  })
  it('allows reusing the name of an inactive category', () => {
    expect(validateCategoryName('old', existing)).toBeNull()
  })
})

describe('isInstallmentCategory', () => {
  it('is true only when flagged', () => {
    expect(isInstallmentCategory({ isInstallment: true })).toBe(true)
    expect(isInstallmentCategory({ isInstallment: false })).toBe(false)
  })
  it('treats a legacy category without the flag as regular', () => {
    expect(isInstallmentCategory({})).toBe(false)
    expect(isInstallmentCategory(undefined)).toBe(false)
  })
})
