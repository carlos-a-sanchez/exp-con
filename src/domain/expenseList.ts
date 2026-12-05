import type { Expense, ExpenseSource, PaymentMethod } from '@shared/types'
import { sumCents } from '@/domain/money'

export type StatusFilter = 'APPROVED' | 'DRAFT' | 'ALL'
export interface ExpenseFilters {
  status: StatusFilter
  month: string | null
  paymentMethod: PaymentMethod | null
  source: ExpenseSource | null
}

export const DEFAULT_FILTERS: ExpenseFilters = { status: 'APPROVED', month: null, paymentMethod: null, source: null }

const created = (e: Pick<Expense, 'createdAt'>) => e.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER

export const sortExpenses = <T extends Pick<Expense, 'date' | 'createdAt'>>(list: T[]): T[] =>
  [...list].sort((a, b) => b.date.localeCompare(a.date) || created(b) - created(a))

export const filterExpenses = <T extends Expense>(list: T[], f: ExpenseFilters): T[] =>
  list.filter((e) =>
    (f.status === 'ALL' || e.status === f.status) &&
    (!f.month || e.monthKey === f.month) &&
    (!f.paymentMethod || e.paymentMethod === f.paymentMethod) &&
    (!f.source || e.source === f.source))

export const totalOf = (list: Pick<Expense, 'totalAmount'>[]): number => sumCents(list.map((e) => e.totalAmount))

export const monthOptions = (list: Pick<Expense, 'monthKey'>[]): string[] =>
  [...new Set(list.map((e) => e.monthKey))].sort().reverse()
