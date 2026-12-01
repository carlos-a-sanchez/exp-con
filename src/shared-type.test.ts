import type { UserId } from '@shared/types'

describe('scaffold', () => {
  it('runs tests and resolves the shared alias', () => {
    const uid: UserId = 'abc'
    expect(uid).toBe('abc')
  })
})
