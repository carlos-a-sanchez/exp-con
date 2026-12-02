export type UserId = string
export type MonthKey = `${number}-${number}`

export interface Category {
  name: string
  icon: string
  color: string
  active: boolean
  createdAt: { seconds: number; nanoseconds: number } | null
}

export interface BudgetTemplateCategory {
  categoryId: string
  defaultAmount: number
}

export interface BudgetTemplate {
  name: string
  categories: BudgetTemplateCategory[]
}
