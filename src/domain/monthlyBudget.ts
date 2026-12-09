import type { BudgetTemplateCategory, MonthlyBudget, MonthlyBudgetCategory, RagFlag } from '@shared/types'
import { parseCents, sumCents } from './money'

export const isValidMonthKey = (key: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(key)

export function ragFlag(spent: number, allocated: number): RagFlag {
  if (allocated <= 0) return spent > 0 ? 'RED' : 'GREEN'
  if (spent >= allocated) return 'RED'
  return spent * 4 >= allocated * 3 ? 'YELLOW' : 'GREEN'
}

export const recomputeCategory = (c: MonthlyBudgetCategory): MonthlyBudgetCategory => {
  const committed = c.spentAmount + (c.installmentsAmount ?? 0)
  return { ...c, remainingAmount: c.allocatedAmount - committed, flag: ragFlag(committed, c.allocatedAmount) }
}

const fresh = (categoryId: string, allocatedAmount: number): MonthlyBudgetCategory =>
  recomputeCategory({ categoryId, allocatedAmount, spentAmount: 0, remainingAmount: 0, flag: 'GREEN' })

export const buildFromTemplate = (rows: BudgetTemplateCategory[]): MonthlyBudgetCategory[] =>
  rows.map((r) => fresh(r.categoryId, r.defaultAmount))

export const buildFromClone = (source: MonthlyBudgetCategory[]): MonthlyBudgetCategory[] =>
  source.map((c) => fresh(c.categoryId, c.allocatedAmount))

export function buildMonth(month: string, categories: MonthlyBudgetCategory[]): MonthlyBudget {
  const totalAllocated = sumCents(categories.map((c) => c.allocatedAmount))
  const totalSpent = sumCents(categories.map((c) => c.spentAmount))
  return { month, totalAllocated, totalSpent, statusFlag: ragFlag(totalSpent, totalAllocated) }
}

export function validateAllocation(text: string): { cents: number } | { error: string } {
  const cents = parseCents(text)
  return cents === null ? { error: 'Enter a valid amount, e.g. 12.50.' } : { cents }
}

export const canDeleteMonth = (month: MonthlyBudget, hasApprovedExpenses: boolean): boolean =>
  month.totalSpent <= 0 && !hasApprovedExpenses

const nameCollator = new Intl.Collator(undefined, { sensitivity: 'base' })

export function sortBudgetCategories(
  items: MonthlyBudgetCategory[],
  nameOf: (categoryId: string) => string | undefined,
): MonthlyBudgetCategory[] {
  const byId = (a: MonthlyBudgetCategory, b: MonthlyBudgetCategory) => (a.categoryId < b.categoryId ? -1 : a.categoryId > b.categoryId ? 1 : 0)
  return items
    .map((c) => ({ c, name: nameOf(c.categoryId) }))
    .sort((a, b) => {
      if (a.name === undefined || b.name === undefined) return a.name === b.name ? byId(a.c, b.c) : a.name === undefined ? 1 : -1
      return nameCollator.compare(a.name, b.name) || byId(a.c, b.c)
    })
    .map((x) => x.c)
}
