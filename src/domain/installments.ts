import type { InstallmentPlan, MonthlyBudgetCategory, MonthlyStatement } from '@shared/types'
import { parseCents } from '@/domain/money'
import { recomputeCategory } from '@/domain/monthlyBudget'

export type InstallmentPlanInput = Pick<InstallmentPlan, 'description' | 'totalAmount' | 'totalMonths' | 'linkedCategoryId'>
export type InstallmentPlanData = Omit<InstallmentPlan, 'createdAt'>
export interface InstallmentPlanRawInput { description: string; totalAmount: string; totalMonths: string; linkedCategoryId: string | null }
export type InstallmentPlanErrors = Partial<Record<keyof InstallmentPlanRawInput, string>>
export type InstallmentPlanValidation = { ok: true; value: InstallmentPlanInput } | { ok: false; errors: InstallmentPlanErrors }

export const MIN_MONTHS = 2
export const MAX_MONTHS = 60

export const buildPlan = (i: InstallmentPlanInput): InstallmentPlanData => ({
  ...i,
  monthlyAmount: Math.floor(i.totalAmount / i.totalMonths),
  remainingMonths: i.totalMonths,
  active: true,
  lastProcessedMonth: null,
})

type Schedule = Pick<InstallmentPlan, 'totalAmount' | 'totalMonths' | 'monthlyAmount' | 'remainingMonths'>

export const installmentDue = (p: Schedule): number =>
  p.remainingMonths === 1 ? p.totalAmount - p.monthlyAmount * (p.totalMonths - 1) : p.monthlyAmount

export function validateInstallmentPlanInput(raw: InstallmentPlanRawInput): InstallmentPlanValidation {
  const errors: InstallmentPlanErrors = {}
  const description = raw.description.trim()
  const totalAmount = parseCents(raw.totalAmount)
  const monthsText = raw.totalMonths.trim()
  const months = /^\d{1,3}$/.test(monthsText) ? Number(monthsText) : null
  if (!description) errors.description = 'Description is required.'
  if (totalAmount === null || totalAmount <= 0) errors.totalAmount = 'Enter a positive amount with up to 2 decimals.'
  if (months === null || months < MIN_MONTHS || months > MAX_MONTHS) errors.totalMonths = `Enter a whole number from ${MIN_MONTHS} to ${MAX_MONTHS}.`
  if (!errors.totalAmount && !errors.totalMonths && totalAmount! < months!) errors.totalAmount = 'The total is too small for that many months.'
  if (!raw.linkedCategoryId) errors.linkedCategoryId = 'Choose a category.'
  if (Object.keys(errors).length) return { ok: false, errors }
  return { ok: true, value: { description, totalAmount: totalAmount!, totalMonths: months!, linkedCategoryId: raw.linkedCategoryId! } }
}

export const isDue = (p: Pick<InstallmentPlan, 'active' | 'remainingMonths' | 'lastProcessedMonth'>, monthKey: string): boolean =>
  p.active && p.remainingMonths > 0 && (p.lastProcessedMonth === null || p.lastProcessedMonth < monthKey)

export const applyPlanToMonth = <T extends InstallmentPlanData>(p: T, monthKey: string): T => {
  const remainingMonths = p.remainingMonths - 1
  return { ...p, remainingMonths, lastProcessedMonth: monthKey, active: remainingMonths > 0 }
}

export const applyInstallmentsToStatement = (s: MonthlyStatement | null, due: number): MonthlyStatement => {
  const base = s ?? { previousRevolvingBalance: 0, currentRevolvingCharges: 0, totalInstallmentsDue: 0, totalStatementBalance: 0 }
  return { ...base, totalInstallmentsDue: base.totalInstallmentsDue + due, totalStatementBalance: base.totalStatementBalance + due }
}

export const applyInstallmentsToCategory = (row: MonthlyBudgetCategory, due: number): MonthlyBudgetCategory =>
  recomputeCategory({ ...row, installmentsAmount: (row.installmentsAmount ?? 0) + due })
