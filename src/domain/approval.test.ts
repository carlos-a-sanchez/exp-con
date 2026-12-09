import { describe, expect, it } from 'vitest'
import type { Expense, MonthlyBudget, MonthlyBudgetCategory, MonthlyStatement } from '@shared/types'
import { ApprovalError, computeApproval } from './approval'

const item = (itemId: string, amount: number, categoryId: string | null) =>
  ({ itemId, description: itemId, quantity: 1, unitAmount: amount, amount, categoryId, aiConfidence: 1 })
const expense = (over: Partial<Expense> = {}): Expense => ({
  status: 'DRAFT', source: 'AI', merchant: 'S', date: '2026-12-01', monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CASH', creditCardId: null, totalAmount: 5000,
  items: [item('1', 1250, 'A'), item('2', 749, 'A'), item('3', 3000, 'B')], createdAt: null, approvedAt: null, ...over,
})
const cat = (categoryId: string, allocatedAmount: number, spentAmount: number): MonthlyBudgetCategory =>
  ({ categoryId, allocatedAmount, spentAmount, remainingAmount: allocatedAmount - spentAmount, flag: 'GREEN' })
const budget = (totalAllocated = 20000, totalSpent = 14000): MonthlyBudget =>
  ({ month: '2026-12', totalAllocated, totalSpent, statusFlag: 'YELLOW' })
const rows = () => ({ A: cat('A', 10000, 0), B: cat('B', 4000, 500), C: cat('C', 100, 0) })
const stmt = (): MonthlyStatement =>
  ({ previousRevolvingBalance: 2000, currentRevolvingCharges: 10000, totalInstallmentsDue: 0, totalStatementBalance: 12000 })

describe('computeApproval categories', () => {
  it('deducts each category by its own items only', () => {
    const r = computeApproval(expense(), budget(), rows(), null)
    expect(r.categories).toEqual([
      { categoryId: 'A', allocatedAmount: 10000, spentAmount: 1999, remainingAmount: 8001, flag: 'GREEN' },
      { categoryId: 'B', allocatedAmount: 4000, spentAmount: 3500, remainingAmount: 500, flag: 'YELLOW' },
    ])
  })
  it('becomes RED at 100%', () => {
    const r = computeApproval(expense({ items: [item('1', 1000, 'A')], totalAmount: 1000 }), budget(), { A: cat('A', 5000, 4000) }, null)
    expect(r.categories[0]).toMatchObject({ spentAmount: 5000, remainingAmount: 0, flag: 'RED' })
  })
})

describe('computeApproval aggregates and statement', () => {
  const e = (over: Partial<Expense> = {}) => expense({ items: [item('1', 1500, 'A')], totalAmount: 1500, ...over })
  it('updates month totals and flag', () => {
    expect(computeApproval(e(), budget(), rows(), null).budget).toMatchObject({ totalSpent: 15500, statusFlag: 'YELLOW' })
  })
  it('recomputes the total from items, not the stored total', () => {
    expect(computeApproval(e({ totalAmount: 1 }), budget(), rows(), null).budget.totalSpent).toBe(15500)
  })
  it('increments credit card statement', () => {
    const r = computeApproval(e({ paymentMethod: 'CREDIT_CARD', creditCardId: 'k1', items: [item('1', 4500, 'A')] }), budget(), rows(), stmt())
    expect(r.statement).toEqual({ ...stmt(), currentRevolvingCharges: 14500, totalStatementBalance: 16500 })
  })
  it('starts a missing statement at zero', () => {
    const r = computeApproval(e({ paymentMethod: 'CREDIT_CARD', creditCardId: 'k1', items: [item('1', 4500, 'A')] }), budget(), rows(), null)
    expect(r.statement).toEqual({ previousRevolvingBalance: 0, currentRevolvingCharges: 4500, totalInstallmentsDue: 0, totalStatementBalance: 4500 })
  })
  it.each(['CASH', 'DEBIT_CARD'] as const)('%s produces no statement', (paymentMethod) => {
    expect(computeApproval(e({ paymentMethod }), budget(), rows(), stmt()).statement).toBeNull()
  })
})

describe('computeApproval errors', () => {
  const code = (fn: () => unknown) => { try { fn() } catch (err) { return err instanceof ApprovalError ? err : null } return null }
  it('rejects approved expenses', () => {
    expect(code(() => computeApproval(expense({ status: 'APPROVED' }), budget(), rows(), null))?.code).toBe('ALREADY_APPROVED')
  })
  it.each([
    ['no items', { items: [] }],
    ['uncategorized', { items: [item('1', 100, null)] }],
    ['zero amount', { items: [item('1', 0, 'A')] }],
    ['no payment', { paymentMethod: null }],
    ['credit without card', { paymentMethod: 'CREDIT_CARD' as const, creditCardId: null }],
  ])('not ready: %s', (_n, over) => {
    expect(code(() => computeApproval(expense(over), budget(), rows(), null))?.code).toBe('NOT_READY')
  })
  it('missing month names the month', () => {
    const err = code(() => computeApproval(expense(), null, rows(), null))
    expect(err?.code).toBe('BUDGET_MISSING')
    expect(err?.message).toContain('2026-12')
  })
  it('missing category row exposes the category id', () => {
    const err = code(() => computeApproval(expense(), budget(), { A: cat('A', 1, 0) }, null))
    expect(err).toMatchObject({ code: 'CATEGORY_MISSING', categoryId: 'B' })
  })
})

describe('computeApproval with installments', () => {
  it('preserves installmentsAmount and accounts for it in remaining', () => {
    const row = { ...cat('A', 100000, 0), installmentsAmount: 50000 }
    const r = computeApproval(expense({ items: [item('1', 20000, 'A')], totalAmount: 20000 }), budget(), { A: row }, null)
    expect(r.categories[0]).toMatchObject({ installmentsAmount: 50000, spentAmount: 20000, remainingAmount: 30000 })
  })
})

describe('computeApproval installment categories', () => {
  const flags = { B: true }
  it('rejects a regular expense using an installment category without changes', () => {
    const err = (() => { try { computeApproval(expense(), budget(), rows(), null, flags) } catch (e) { return e as ApprovalError } return null })()
    expect(err).toMatchObject({ code: 'INSTALLMENT_CATEGORY', categoryId: 'B' })
  })
  it('approves when no used category is flagged', () => {
    expect(() => computeApproval(expense(), budget(), rows(), null, { C: true })).not.toThrow()
    expect(() => computeApproval(expense(), budget(), rows(), null, {})).not.toThrow()
  })
})
