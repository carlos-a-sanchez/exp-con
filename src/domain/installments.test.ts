import { describe, expect, it } from 'vitest'
import type { InstallmentPlan, MonthlyBudgetCategory, MonthlyStatement } from '@shared/types'
import {
  applyInstallmentsToCategory, applyInstallmentsToStatement, applyPlanToMonth, buildPlan, installmentDue, isDue,
  validateInstallmentPlanInput,
} from './installments'

const plan = (o: Partial<InstallmentPlan> = {}): InstallmentPlan => ({
  description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'elec', active: true, lastProcessedMonth: null, createdAt: null, ...o,
})

describe('buildPlan', () => {
  it('12 x 500.00 gives 50000 monthly and 12 remaining', () => {
    expect(buildPlan({ description: 'Laptop', totalAmount: 600000, totalMonths: 12, linkedCategoryId: 'elec' })).toEqual({
      description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
      linkedCategoryId: 'elec', active: true, lastProcessedMonth: null,
    })
  })
  it('non-divisible total sums exactly (33333, 33333, 33334)', () => {
    const p = { ...plan(), ...buildPlan({ description: 'x', totalAmount: 100000, totalMonths: 3, linkedCategoryId: 'c' }) }
    expect(p.monthlyAmount).toBe(33333)
    const due = [3, 2, 1].map((remainingMonths) => installmentDue({ ...p, remainingMonths }))
    expect(due).toEqual([33333, 33333, 33334])
    expect(due.reduce((a, b) => a + b, 0)).toBe(100000)
  })
})

const raw = (o: Record<string, string | null> = {}) =>
  ({ description: 'Laptop', totalAmount: '6000.00', totalMonths: '12', linkedCategoryId: 'elec', ...o }) as Parameters<typeof validateInstallmentPlanInput>[0]

describe('validateInstallmentPlanInput', () => {
  it('accepts valid input and trims the description', () => {
    expect(validateInstallmentPlanInput(raw({ description: '  Laptop  ' }))).toEqual({
      ok: true, value: { description: 'Laptop', totalAmount: 600000, totalMonths: 12, linkedCategoryId: 'elec' },
    })
  })
  it.each(['', '0', '-5', 'abc', '10.123', '0.00'])('rejects total "%s"', (t) => {
    const r = validateInstallmentPlanInput(raw({ totalAmount: t }))
    expect(r.ok === false && r.errors.totalAmount).toBeTruthy()
  })
  it.each(['0', '1', '61', '6.5', 'x', ''])('rejects months "%s"', (m) => {
    const r = validateInstallmentPlanInput(raw({ totalMonths: m }))
    expect(r.ok === false && r.errors.totalMonths).toBeTruthy()
  })
  it('rejects a total below one cent per month', () => {
    const r = validateInstallmentPlanInput(raw({ totalAmount: '0.05', totalMonths: '12' }))
    expect(r.ok === false && r.errors.totalAmount).toBeTruthy()
  })
  it('requires a category and a description', () => {
    const r = validateInstallmentPlanInput(raw({ linkedCategoryId: null, description: '   ' }))
    expect(r.ok === false && r.errors.linkedCategoryId).toBeTruthy()
    expect(r.ok === false && r.errors.description).toBeTruthy()
  })
})

describe('isDue / applyPlanToMonth', () => {
  it('is due when active and not processed for that month or later', () => {
    expect(isDue(plan(), '2026-12')).toBe(true)
    expect(isDue(plan({ lastProcessedMonth: '2026-11' }), '2026-12')).toBe(true)
    expect(isDue(plan({ lastProcessedMonth: '2026-12' }), '2026-12')).toBe(false)
    expect(isDue(plan({ active: false }), '2026-12')).toBe(false)
    expect(isDue(plan({ remainingMonths: 0 }), '2026-12')).toBe(false)
  })
  it('decrements and records the month', () => {
    expect(applyPlanToMonth(plan(), '2026-12')).toMatchObject({ remainingMonths: 11, lastProcessedMonth: '2026-12', active: true })
  })
  it('deactivates at zero', () => {
    expect(applyPlanToMonth(plan({ remainingMonths: 1 }), '2026-12')).toMatchObject({ remainingMonths: 0, active: false })
  })
  it('final installment absorbs the remainder', () => {
    expect(installmentDue(plan({ totalAmount: 100000, totalMonths: 3, monthlyAmount: 33333, remainingMonths: 1 }))).toBe(33334)
  })
})

describe('applyInstallmentsToStatement', () => {
  it('creates a zero statement when missing', () => {
    expect(applyInstallmentsToStatement(null, 50000)).toEqual({
      previousRevolvingBalance: 0, currentRevolvingCharges: 0, totalInstallmentsDue: 50000, totalStatementBalance: 50000,
    })
  })
  it('keeps revolving charges and adds to balance', () => {
    const s: MonthlyStatement = { previousRevolvingBalance: 0, currentRevolvingCharges: 10000, totalInstallmentsDue: 0, totalStatementBalance: 10000 }
    expect(applyInstallmentsToStatement(s, 62345)).toEqual({ ...s, totalInstallmentsDue: 62345, totalStatementBalance: 72345 })
  })
})

describe('applyInstallmentsToCategory', () => {
  const row: MonthlyBudgetCategory = { categoryId: 'elec', allocatedAmount: 100000, spentAmount: 0, remainingAmount: 100000, flag: 'GREEN' }
  it('adds and recomputes', () => {
    expect(applyInstallmentsToCategory(row, 50000)).toMatchObject({ installmentsAmount: 50000, remainingAmount: 50000, flag: 'GREEN' })
  })
  it('accumulates', () => {
    expect(applyInstallmentsToCategory(applyInstallmentsToCategory(row, 50000), 20000).installmentsAmount).toBe(70000)
  })
})
