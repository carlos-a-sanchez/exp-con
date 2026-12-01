import { describe, expect, it } from 'vitest'
import { userPath } from './paths'

describe('userPath', () => {
  it('roots at users/{uid}', () => {
    expect(userPath('abc123')).toBe('users/abc123')
  })
  it('appends segments', () => {
    expect(userPath('abc123', 'categories', 'c1')).toBe('users/abc123/categories/c1')
  })
  it('throws without a uid', () => {
    expect(() => userPath(null)).toThrow(/uid/i)
    expect(() => userPath(undefined)).toThrow(/uid/i)
    expect(() => userPath('')).toThrow(/uid/i)
  })
})
