import type { Expense, InstallmentPlan, MonthlyBudget, MonthlyBudgetCategory, PaymentMethod } from '@shared/types'
import { ApprovalError } from '@/domain/approval'
import { installmentDue } from '@/domain/installments'
import { parseCents } from '@/domain/money'
import { ragFlag, recomputeCategory } from '@/domain/monthlyBudget'

export type InstallmentPaymentMethod = Extract<PaymentMethod, 'CASH' | 'DEBIT_CARD'>
export const INSTALLMENT_PAYMENT_METHODS: InstallmentPaymentMethod[] = ['CASH', 'DEBIT_CARD']

export interface InstallmentPaymentRawInput { planId: string | null; amount: string; date: string; paymentMethod: string | null }
export interface InstallmentPaymentInput {
  planId: string
  amount: number
  date: string
  monthKey: string
  paymentMethod: InstallmentPaymentMethod
}
export type InstallmentPaymentErrors = Partial<Record<keyof InstallmentPaymentRawInput, string>>
export type InstallmentPaymentValidation = { ok: true; value: InstallmentPaymentInput } | { ok: false; errors: InstallmentPaymentErrors }
export type InstallmentExpense = Omit<Expense, 'createdAt' | 'approvedAt' | 'updatedAt'>

const isRealDate = (s: string): boolean => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!))
  return d.getUTCFullYear() === +m[1]! && d.getUTCMonth() === +m[2]! - 1 && d.getUTCDate() === +m[3]!
}

export const defaultPaymentAmount = (plan: Pick<InstallmentPlan, 'totalAmount' | 'totalMonths' | 'monthlyAmount' | 'remainingMonths'>): number =>
  installmentDue(plan)

export function validateInstallmentPayment(raw: InstallmentPaymentRawInput): InstallmentPaymentValidation {
  const errors: InstallmentPaymentErrors = {}
  const amount = parseCents(raw.amount)
  if (!raw.planId) errors.planId = 'Choose an installment plan.'
  if (amount === null || amount <= 0) errors.amount = 'Enter a positive amount with up to 2 decimals.'
  if (!isRealDate(raw.date)) errors.date = 'Enter a valid date.'
  if (!INSTALLMENT_PAYMENT_METHODS.includes(raw.paymentMethod as InstallmentPaymentMethod)) errors.paymentMethod = 'Choose Cash or Debit Card.'
  if (Object.keys(errors).length) return { ok: false, errors }
  return {
    ok: true,
    value: { planId: raw.planId!, amount: amount!, date: raw.date, monthKey: raw.date.slice(0, 7), paymentMethod: raw.paymentMethod as InstallmentPaymentMethod },
  }
}

export interface InstallmentPaymentResult { expense: InstallmentExpense; row: MonthlyBudgetCategory; budget: MonthlyBudget }

export function computeInstallmentPayment(
  input: InstallmentPaymentInput,
  plan: InstallmentPlan,
  categoryIsInstallment: boolean,
  budget: MonthlyBudget | null,
  row: MonthlyBudgetCategory | undefined,
): InstallmentPaymentResult {
  if (!INSTALLMENT_PAYMENT_METHODS.includes(input.paymentMethod) || input.amount <= 0) throw new ApprovalError('NOT_READY', 'Invalid installment payment.')
  if (!plan.active) throw new ApprovalError('PLAN_INACTIVE', 'This installment plan is no longer active.')
  if (!categoryIsInstallment) throw new ApprovalError('CATEGORY_NOT_INSTALLMENT', 'The plan category is not flagged as an installment category.', plan.linkedCategoryId)
  if (!budget) throw new ApprovalError('BUDGET_MISSING', `No budget exists for ${input.monthKey}; create it first.`)
  if (!row) throw new ApprovalError('CATEGORY_MISSING', `Category ${plan.linkedCategoryId} has no budget in ${input.monthKey}.`, plan.linkedCategoryId)
  const totalSpent = budget.totalSpent + input.amount
  return {
    expense: {
      status: 'APPROVED', source: 'INSTALLMENT', merchant: plan.description, date: input.date, monthKey: input.monthKey,
      receiptImageUrl: null, paymentMethod: input.paymentMethod, creditCardId: null, installmentPlanId: input.planId, totalAmount: input.amount,
      items: [{ itemId: 'installment', description: plan.description, quantity: 1, unitAmount: input.amount, amount: input.amount, categoryId: plan.linkedCategoryId, aiConfidence: 1 }],
    },
    row: recomputeCategory({
      ...row, spentAmount: row.spentAmount + input.amount, installmentsAmount: Math.max(0, (row.installmentsAmount ?? 0) - input.amount),
    }),
    budget: { ...budget, totalSpent, statusFlag: ragFlag(totalSpent, budget.totalAllocated) },
  }
}
