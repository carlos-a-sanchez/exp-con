import type { BudgetTemplateCategory } from '@shared/types'
import { MAX_CENTS, sumCents } from './money'

const key = (name: string) => name.trim().toLowerCase()

export function validateTemplateName(name: string, existing: { id: string; name: string }[], ignoreId?: string): string | null {
  const n = key(name)
  if (!n) return 'Name is required.'
  return existing.some((t) => t.id !== ignoreId && key(t.name) === n) ? 'A template with this name already exists.' : null
}

export function validateTemplateRows(rows: BudgetTemplateCategory[]): string | null {
  if (!rows.length) return 'Add at least one category.'
  if (new Set(rows.map((r) => r.categoryId)).size !== rows.length) return 'Each category can be added only once.'
  const bad = rows.some((r) => !Number.isSafeInteger(r.defaultAmount) || r.defaultAmount < 0 || r.defaultAmount > MAX_CENTS)
  return bad ? 'Enter a valid amount for every category.' : null
}

export const templateTotal = (rows: BudgetTemplateCategory[]): number => sumCents(rows.map((r) => r.defaultAmount))
