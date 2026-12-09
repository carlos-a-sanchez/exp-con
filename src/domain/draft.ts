import type { Expense, ExpenseItem, PaymentMethod } from '@shared/types'
import { formatCents, parseCents, sumCents } from '@/domain/money'

export type Draft = Expense

export function recomputeTotal(d: Draft): Draft {
  return { ...d, totalAmount: sumCents(d.items.map((i) => i.amount)) }
}

const mapItem = (d: Draft, itemId: string, fn: (i: ExpenseItem) => ExpenseItem): Draft =>
  recomputeTotal({ ...d, items: d.items.map((i) => (i.itemId === itemId ? fn(i) : i)) })

export function setItemAmount(d: Draft, itemId: string, text: string): Draft | null {
  const cents = /^\s*\d*(\.\d{0,2})?\s*$/.test(text) ? parseCents(text) : null
  if (cents === null) return null
  return mapItem(d, itemId, (i) => ({ ...i, amount: cents, unitAmount: i.quantity === 1 ? cents : i.unitAmount }))
}

export const setItemCategory = (d: Draft, itemId: string, categoryId: string | null): Draft =>
  mapItem(d, itemId, (i) => ({ ...i, categoryId }))

export const setItemDescription = (d: Draft, itemId: string, description: string): Draft =>
  mapItem(d, itemId, (i) => ({ ...i, description }))

export const addItem = (d: Draft, newId: () => string = () => crypto.randomUUID()): Draft =>
  recomputeTotal({
    ...d,
    items: [...d.items, { itemId: newId(), description: '', quantity: 1, unitAmount: 0, amount: 0, categoryId: null, aiConfidence: 0 }],
  })

export const removeItem = (d: Draft, itemId: string): Draft =>
  recomputeTotal({ ...d, items: d.items.filter((i) => i.itemId !== itemId) })

export function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const t = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s
}

export function setDate(d: Draft, date: string): Draft | null {
  return validDate(date) ? { ...d, date, monthKey: date.slice(0, 7) } : null
}

export const emptyManualDraft = (today: string): Draft => ({
  status: 'DRAFT', source: 'MANUAL', merchant: '', date: today, monthKey: today.slice(0, 7), receiptImageUrl: null,
  paymentMethod: null, creditCardId: null, totalAmount: 0, items: [], createdAt: null, approvedAt: null,
})

export const setPaymentMethod = (d: Draft, paymentMethod: PaymentMethod | null): Draft =>
  ({ ...d, paymentMethod, creditCardId: paymentMethod === 'CREDIT_CARD' ? d.creditCardId : null })

export function validateDraft(d: Draft, activeCategoryIds: string[], installmentCategoryIds: string[] = []): string[] {
  const active = new Set(activeCategoryIds)
  const issues: string[] = []
  if (!d.merchant.trim()) issues.push('Merchant is required')
  if (!validDate(d.date)) issues.push('Date is invalid')
  if (d.items.length === 0) issues.push('Add at least one item')
  if (d.items.some((i) => !i.description.trim())) issues.push('Every item needs a description')
  if (d.items.some((i) => i.amount <= 0)) issues.push('Every item needs an amount greater than 0')
  if (d.items.some((i) => !i.categoryId || !active.has(i.categoryId))) issues.push('Every item needs a category')
  if (d.items.some((i) => i.categoryId && installmentCategoryIds.includes(i.categoryId))) issues.push('Installment categories only accept installment payments; choose another category')
  if (!d.paymentMethod) issues.push('Choose a payment method')
  else if (d.paymentMethod === 'CREDIT_CARD' && !d.creditCardId) issues.push('Choose a credit card')
  return issues
}

export const canApprove = (d: Draft, activeCategoryIds: string[], installmentCategoryIds: string[] = []): boolean =>
  validateDraft(d, activeCategoryIds, installmentCategoryIds).length === 0

export const isEmptyDraft = (d: Draft): boolean => d.items.length === 0 && !d.merchant.trim()

export const selectEmptyDrafts = <T extends Draft>(drafts: T[]): T[] => drafts.filter(isEmptyDraft)

export const deleteDraftText = (d: Pick<Draft, 'merchant' | 'totalAmount'>): string =>
  `${d.merchant.trim() || '(No merchant)'} - ${formatCents(d.totalAmount)}. This cannot be undone.`
