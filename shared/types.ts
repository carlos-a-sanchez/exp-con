export type UserId = string
export type MonthKey = `${number}-${number}`

export interface Category {
  name: string
  icon: string
  color: string
  active: boolean
  isInstallment?: boolean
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
  installmentsAmount?: number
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

export type ExpenseStatus = 'DRAFT' | 'APPROVED'
export type ExpenseSource = 'AI' | 'MANUAL' | 'INSTALLMENT'
export type PaymentMethod = 'CASH' | 'DEBIT_CARD' | 'CREDIT_CARD'

export interface ExpenseItem {
  itemId: string
  description: string
  quantity: number
  unitAmount: number
  amount: number
  categoryId: string | null
  aiConfidence: number
}

export interface Expense {
  status: ExpenseStatus
  source: ExpenseSource
  merchant: string
  date: string
  monthKey: string
  receiptImageUrl: string | null
  paymentMethod: PaymentMethod | null
  creditCardId: string | null
  installmentPlanId?: string
  totalAmount: number
  items: ExpenseItem[]
  createdAt: { seconds: number; nanoseconds: number } | null
  updatedAt?: { seconds: number; nanoseconds: number } | null
  approvedAt: { seconds: number; nanoseconds: number } | null
}

export interface MonthlyStatement {
  previousRevolvingBalance: number
  currentRevolvingCharges: number
  totalInstallmentsDue: number
  totalStatementBalance: number
}

export interface InstallmentPlan {
  description: string
  totalAmount: number
  totalMonths: number
  monthlyAmount: number
  remainingMonths: number
  linkedCategoryId: string
  active: boolean
  lastProcessedMonth: string | null
  createdAt: { seconds: number; nanoseconds: number } | null
}
