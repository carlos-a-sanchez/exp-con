import { describe, expect, it } from 'vitest'
import type { InstallmentPlan, MonthlyBudget, MonthlyBudgetCategory } from '@shared/types'
import { ApprovalError } from './approval'
import {
  computeInstallmentPayment, defaultPaymentAmount, validateInstallmentPayment, type InstallmentPaymentInput,
} from './installmentPayment'

const raw = (over = {}) => ({ planId: 'p1', amount: '500.00', date: '2026-12-08', paymentMethod: 'CASH', ...over })

describe('validateInstallmentPayment', () => {
  it('converts decimals to exact cents', () => {
    expect(validateInstallmentPayment(raw({ amount: '12.34' }))).toMatchObject({ ok: true, value: { amount: 1234, monthKey: '2026-12' } })
    expect(validateInstallmentPayment(raw({ amount: '0.29' }))).toMatchObject({ ok: true, value: { amount: 29 } })
  })
  it.each(['', '0', '-5', 'abc', '1.234'])('rejects amount %j', (amount) => {
    const r = validateInstallmentPayment(raw({ amount }))
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errors.amount).toBeTruthy()
  })
  it('reports each missing field', () => {
    const r = validateInstallmentPayment(raw({ planId: null, date: '', paymentMethod: null }))
    expect(r).toMatchObject({ ok: false, errors: { planId: expect.any(String), date: expect.any(String), paymentMethod: expect.any(String) } })
  })
  it.each(['2026-13-01', '2026-02-30', 'tomorrow'])('rejects date %j', (date) => {
    expect(validateInstallmentPayment(raw({ date }))).toMatchObject({ ok: false, errors: { date: expect.any(String) } })
  })
  it.each(['CASH', 'DEBIT_CARD'])('accepts %s', (paymentMethod) => {
    expect(validateInstallmentPayment(raw({ paymentMethod })).ok).toBe(true)
  })
  it('rejects CREDIT_CARD', () => {
    expect(validateInstallmentPayment(raw({ paymentMethod: 'CREDIT_CARD' }))).toMatchObject({ ok: false, errors: { paymentMethod: expect.any(String) } })
  })
})

const plan = (over: Partial<InstallmentPlan> = {}): InstallmentPlan => ({
  description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'I', active: true, lastProcessedMonth: null, createdAt: null, ...over,
})

describe('defaultPaymentAmount', () => {
  it('is the monthly amount', () => expect(defaultPaymentAmount(plan())).toBe(50000))
  it('is the remainder on the final installment', () => {
    expect(defaultPaymentAmount(plan({ totalAmount: 100000, totalMonths: 3, monthlyAmount: 33333, remainingMonths: 1 }))).toBe(33334)
  })
})

const input = (over: Partial<InstallmentPaymentInput> = {}): InstallmentPaymentInput =>
  ({ planId: 'p1', amount: 50000, date: '2026-12-08', monthKey: '2026-12', paymentMethod: 'CASH', ...over })
const budget = (): MonthlyBudget => ({ month: '2026-12', totalAllocated: 200000, totalSpent: 10000, statusFlag: 'GREEN' })
const row = (over: Partial<MonthlyBudgetCategory> = {}): MonthlyBudgetCategory =>
  ({ categoryId: 'I', allocatedAmount: 100000, spentAmount: 0, remainingAmount: 50000, installmentsAmount: 50000, flag: 'YELLOW', ...over })
const code = (fn: () => unknown) => { try { fn() } catch (e) { return e instanceof ApprovalError ? e.code : null } return null }

describe('computeInstallmentPayment', () => {
  it('builds an approved installment expense', () => {
    const { expense } = computeInstallmentPayment(input(), plan(), true, budget(), row())
    expect(expense).toEqual({
      status: 'APPROVED', source: 'INSTALLMENT', merchant: 'Laptop', date: '2026-12-08', monthKey: '2026-12', receiptImageUrl: null,
      paymentMethod: 'CASH', creditCardId: null, installmentPlanId: 'p1', totalAmount: 50000,
      items: [{ itemId: 'installment', description: 'Laptop', quantity: 1, unitAmount: 50000, amount: 50000, categoryId: 'I', aiConfidence: 1 }],
    })
  })
  it('increases spent exactly and updates month totals', () => {
    const r = computeInstallmentPayment(input(), plan(), true, budget(), row())
    expect(r.row.spentAmount).toBe(50000)
    expect(r.budget).toMatchObject({ totalSpent: 60000, statusFlag: 'GREEN' })
  })
  it('releases the reservation so remaining is not reduced twice', () => {
    const r = computeInstallmentPayment(input(), plan(), true, budget(), row())
    expect(r.row).toMatchObject({ installmentsAmount: 0, remainingAmount: 50000, flag: 'GREEN' })
  })
  it('floors the released reservation at zero', () => {
    const r = computeInstallmentPayment(input({ amount: 70000 }), plan(), true, budget(), row())
    expect(r.row.installmentsAmount).toBe(0)
    expect(r.row.spentAmount).toBe(70000)
  })
  it('keeps a larger reservation partially', () => {
    const r = computeInstallmentPayment(input({ amount: 20000 }), plan(), true, budget(), row({ installmentsAmount: 50000 }))
    expect(r.row.installmentsAmount).toBe(30000)
  })
  it('treats a missing reservation as zero', () => {
    const r = computeInstallmentPayment(input(), plan(), true, budget(), row({ installmentsAmount: undefined }))
    expect(r.row).toMatchObject({ installmentsAmount: 0, spentAmount: 50000 })
  })
  it('fails without a budget or row', () => {
    expect(code(() => computeInstallmentPayment(input(), plan(), true, null, row()))).toBe('BUDGET_MISSING')
    expect(code(() => computeInstallmentPayment(input(), plan(), true, budget(), undefined))).toBe('CATEGORY_MISSING')
  })
  it('fails for an inactive plan', () => {
    expect(code(() => computeInstallmentPayment(input(), plan({ active: false }), true, budget(), row()))).toBe('PLAN_INACTIVE')
  })
  it('fails when the category is not an installment category', () => {
    expect(code(() => computeInstallmentPayment(input(), plan(), false, budget(), row()))).toBe('CATEGORY_NOT_INSTALLMENT')
  })
  it('rejects a credit card payload', () => {
    expect(code(() => computeInstallmentPayment(input({ paymentMethod: 'CREDIT_CARD' as never }), plan(), true, budget(), row()))).toBe('NOT_READY')
  })
})
