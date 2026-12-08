import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BudgetSummaryBanner from './BudgetSummaryBanner.vue'

const mountBanner = (totalAllocated: number, totalSpent: number) =>
  mount({ template: '<v-app><BudgetSummaryBanner :month="m" /></v-app>', components: { BudgetSummaryBanner }, data: () => ({ m: { totalAllocated, totalSpent } }) },
    { attachTo: document.body })
const text = (id: string) => document.body.querySelector(`[data-testid="${id}"]`)?.textContent?.trim()

describe('BudgetSummaryBanner', () => {
  it('shows totals, available and GREEN within budget', () => {
    document.body.innerHTML = ''
    mountBanner(200000, 50000)
    expect(text('summary-allocated')).toContain('2,000.00')
    expect(text('summary-spent')).toContain('500.00')
    expect(text('summary-available-label')).toBe('Available')
    expect(text('summary-available')).toContain('1,500.00')
    expect(text('summary-flag')).toContain('On track')
  })

  it('shows Overspent with a positive amount and RED', () => {
    document.body.innerHTML = ''
    mountBanner(200000, 250050)
    expect(text('summary-available-label')).toBe('Overspent')
    expect(text('summary-available')).toContain('500.50')
    expect(text('summary-available')).not.toContain('-')
    expect(text('summary-flag')).toContain('Over budget')
  })

  it('is GREEN with zero allocation', () => {
    document.body.innerHTML = ''
    mountBanner(0, 0)
    expect(text('summary-flag')).toContain('On track')
  })
})
