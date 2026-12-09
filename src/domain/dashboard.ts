import type { MonthlyBudget, RagFlag } from '@shared/types'
import { ragFlag } from './monthlyBudget'

export interface Availability { label: 'Available' | 'Overspent'; cents: number }

export const FLAG_COLOR: Record<RagFlag, string> = { GREEN: 'success', YELLOW: 'warning', RED: 'error' }
export const FLAG_LABEL: Record<RagFlag, string> = { GREEN: 'On track', YELLOW: 'Warning', RED: 'Over budget' }

export const burnPercent = (spent: number, allocated: number): number =>
  allocated > 0 ? Math.min(100, Math.floor((spent * 100) / allocated)) : spent > 0 ? 100 : 0

export const percentSpent = (spent: number, allocated: number): number =>
  allocated > 0 ? Math.floor((spent * 100) / allocated) : spent > 0 ? 100 : 0

export const availability = (allocated: number, spent: number): Availability =>
  spent > allocated ? { label: 'Overspent', cents: spent - allocated } : { label: 'Available', cents: allocated - spent }

export const summarize = (m: Pick<MonthlyBudget, 'totalAllocated' | 'totalSpent'>) => ({
  allocated: m.totalAllocated,
  spent: m.totalSpent,
  availability: availability(m.totalAllocated, m.totalSpent),
  flag: ragFlag(m.totalSpent, m.totalAllocated),
})

export function defaultMonth(ids: string[], now: Date = new Date()): string | null {
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  return ids.includes(current) ? current : [...ids].sort().at(-1) ?? null
}
