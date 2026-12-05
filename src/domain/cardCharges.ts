import type { Expense } from '@shared/types'
import { sumCents } from '@/domain/money'

export const chargesTotal = (expenses: Pick<Expense, 'totalAmount'>[]): number => sumCents(expenses.map((e) => e.totalAmount))

export const sortCharges = <T extends Pick<Expense, 'date'>>(expenses: T[]): T[] =>
  [...expenses].sort((a, b) => b.date.localeCompare(a.date))
