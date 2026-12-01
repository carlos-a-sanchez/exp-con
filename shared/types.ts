export type UserId = string
export type MonthKey = `${number}-${number}`

export interface Category {
  name: string
  icon: string
  color: string
  active: boolean
  createdAt: { seconds: number; nanoseconds: number } | null
}
