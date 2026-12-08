import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CategoryBudgetCard from './CategoryBudgetCard.vue'

type Props = { allocated: number; spent: number; active?: boolean; name?: string }
function mountCard({ allocated, spent, active = true, name = 'Groceries' }: Props) {
  document.body.innerHTML = ''
  const row = { categoryId: 'c1', allocatedAmount: allocated, spentAmount: spent, remainingAmount: allocated - spent, flag: 'GREEN' as const }
  return mount({ template: '<v-app><CategoryBudgetCard :row="row" :category="cat" /></v-app>', components: { CategoryBudgetCard },
    data: () => ({ row, cat: { name, icon: 'mdi-tag', color: '#2196F3', active } }) }, { attachTo: document.body })
}
const $ = (id: string) => document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const text = (id: string) => $(id)?.textContent?.trim()

describe('CategoryBudgetCard', () => {
  it('shows allocated, utilized and available', () => {
    mountCard({ allocated: 45000, spent: 20000 })
    expect(text('card-name')).toBe('Groceries')
    expect(text('card-allocated')).toContain('450.00')
    expect(text('card-utilized')).toContain('200.00')
    expect(text('card-available-label')).toBe('Available')
    expect(text('card-available')).toContain('250.00')
  })

  it('shows Overspent with the absolute amount', () => {
    mountCard({ allocated: 10000, spent: 12550 })
    expect(text('card-available-label')).toBe('Overspent')
    expect(text('card-available')).toContain('25.50')
    expect(text('card-available')).not.toContain('-')
  })

  it.each([[7400, 'On track', 'bg-success'], [7500, 'Warning', 'bg-warning'], [10000, 'Over budget', 'bg-error']])(
    'spent %i shows %s', (spent, label, cls) => {
      mountCard({ allocated: 10000, spent })
      expect(text('card-flag')).toContain(label)
      expect($('card-flag')!.className).toMatch(/(success|warning|error)/)
      expect($('card-flag')!.className).toContain(cls.replace('bg-', ''))
    })

  it('sets the burn bar value and caps at 100', () => {
    mountCard({ allocated: 10000, spent: 7550 })
    expect($('card-burn')!.getAttribute('aria-valuenow')).toBe('75')
    expect($('card-burn')!.getAttribute('aria-label')).toContain('Groceries')
    mountCard({ allocated: 10000, spent: 15000 })
    expect($('card-burn')!.getAttribute('aria-valuenow')).toBe('100')
  })

  it('handles zero allocation', () => {
    mountCard({ allocated: 0, spent: 500 })
    expect(text('card-flag')).toContain('Over budget')
    expect($('card-burn')!.getAttribute('aria-valuenow')).toBe('100')
    mountCard({ allocated: 0, spent: 0 })
    expect(text('card-flag')).toContain('On track')
  })

  it('shows an Inactive indicator', () => {
    mountCard({ allocated: 100, spent: 0, active: false })
    expect(text('card-inactive')).toBe('Inactive')
    mountCard({ allocated: 100, spent: 0 })
    expect($('card-inactive')).toBeNull()
  })
})
