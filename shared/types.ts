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

export type RagFlag = 'GREEN' | 'YELLOW' | 'RED'

export interface MonthlyBudget {
  month: string
  totalAllocated: number
  totalSpent: number
  statusFlag: RagFlag
}

export interface MonthlyBudgetCategory {
  categoryId: string
  allocatedAmount: number
  spentAmount: number
  remainingAmount: number
  flag: RagFlag
}

export interface CreditCard {
  name: string
  bank: string
  last4: string
  closingDay: number
  dueDay: number
  creditLimit: number
  active: boolean
  createdAt: { seconds: number; nanoseconds: number } | null
}
