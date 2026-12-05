import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  log: [] as string[],
  docs: {} as Record<string, unknown>,
  doc: vi.fn((_db: unknown, p: string) => ({ path: p })),
  serverTimestamp: vi.fn(() => 'TS'),
}))
const tx = {
  get: vi.fn(async (r: { path: string }) => { m.log.push(`get ${r.path}`); const d = m.docs[r.path]; return { exists: () => d !== undefined, data: () => d } }),
  update: vi.fn((r: { path: string }, _d: unknown) => { m.log.push(`update ${r.path}`) }),
  set: vi.fn((r: { path: string }, _d: unknown) => { m.log.push(`set ${r.path}`) }),
}
vi.mock('firebase/firestore', () => ({
  doc: m.doc, serverTimestamp: m.serverTimestamp,
  runTransaction: async (_db: unknown, fn: (t: typeof tx) => Promise<void>) => fn(tx),
}))

import { createFirebaseExpenseApprovalService } from './firebaseExpenseApprovalService'

const item = (itemId: string, amount: number, categoryId: string) => ({ itemId, description: itemId, quantity: 1, unitAmount: amount, amount, categoryId, aiConfidence: 1 })
const E = 'users/u1/expenses/d1'
const M = 'users/u1/monthlyBudgets/2026-12'
const expense = (over = {}) => ({
  status: 'DRAFT', monthKey: '2026-12', paymentMethod: 'CASH', creditCardId: null, totalAmount: 4000,
  items: [item('1', 1000, 'A'), item('2', 3000, 'B')], ...over,
})
const seed = () => {
  m.docs = {
    [E]: expense(),
    [M]: { month: '2026-12', totalAllocated: 10000, totalSpent: 0, statusFlag: 'GREEN' },
    [`${M}/categories/A`]: { categoryId: 'A', allocatedAmount: 5000, spentAmount: 0, remainingAmount: 5000, flag: 'GREEN' },
    [`${M}/categories/B`]: { categoryId: 'B', allocatedAmount: 5000, spentAmount: 0, remainingAmount: 5000, flag: 'GREEN' },
  }
}
const svc = () => createFirebaseExpenseApprovalService({} as never)

describe('firebaseExpenseApprovalService', () => {
  beforeEach(() => { vi.clearAllMocks(); m.log.length = 0; seed() })

  it('reads everything before writing and writes expense, month and categories', async () => {
    await svc().approve('u1', 'd1')
    const firstWrite = m.log.findIndex((l) => !l.startsWith('get'))
    expect(m.log.slice(firstWrite).every((l) => !l.startsWith('get'))).toBe(true)
    expect(tx.update).toHaveBeenCalledWith({ path: E }, { status: 'APPROVED', approvedAt: 'TS', updatedAt: 'TS' })
    expect(tx.update).toHaveBeenCalledWith({ path: M }, { totalSpent: 4000, statusFlag: 'GREEN' })
    expect(tx.update).toHaveBeenCalledWith({ path: `${M}/categories/B` }, { spentAmount: 3000, remainingAmount: 2000, flag: 'GREEN' })
    expect(tx.set).not.toHaveBeenCalled()
  })

  it('writes the card statement for credit card expenses', async () => {
    m.docs[E] = expense({ paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' })
    m.docs['users/u1/creditCards/k1'] = { name: 'Visa' }
    await svc().approve('u1', 'd1')
    expect(tx.set).toHaveBeenCalledWith(
      { path: 'users/u1/creditCards/k1/monthlyStatements/2026-12' },
      { previousRevolvingBalance: 0, currentRevolvingCharges: 4000, totalInstallmentsDue: 0, totalStatementBalance: 4000 },
    )
  })

  it.each([
    ['approved expense', () => { m.docs[E] = expense({ status: 'APPROVED' }) }, 'ALREADY_APPROVED'],
    ['missing month', () => { delete m.docs[M] }, 'BUDGET_MISSING'],
    ['missing category row', () => { delete m.docs[`${M}/categories/B`] }, 'CATEGORY_MISSING'],
    ['missing card', () => { m.docs[E] = expense({ paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' }) }, 'CARD_MISSING'],
  ])('fails without writing: %s', async (_n, arrange, code) => {
    arrange()
    await expect(svc().approve('u1', 'd1')).rejects.toMatchObject({ code })
    expect(tx.update).not.toHaveBeenCalled()
    expect(tx.set).not.toHaveBeenCalled()
  })
})
