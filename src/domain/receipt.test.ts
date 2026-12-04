import { describe, expect, it } from 'vitest'
import { MAX_RECEIPT_BYTES, validateReceiptFile } from './receipt'

const f = (type: string, size = 100) => ({ type, size })

describe('validateReceiptFile', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])('accepts %s', (t) => {
    expect(validateReceiptFile(f(t))).toBeNull()
  })
  it('accepts exactly 10 MB', () => {
    expect(validateReceiptFile(f('image/png', MAX_RECEIPT_BYTES))).toBeNull()
  })
  it('rejects unsupported types', () => {
    expect(validateReceiptFile(f('text/plain'))).toMatch(/image or PDF/i)
  })
  it('rejects files over 10 MB', () => {
    expect(validateReceiptFile(f('image/png', MAX_RECEIPT_BYTES + 1))).toMatch(/10 MB/)
  })
})
