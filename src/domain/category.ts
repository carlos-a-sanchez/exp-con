import type { Category } from '@shared/types'

export const CATEGORY_ICONS = [
  'mdi-food', 'mdi-cart', 'mdi-home', 'mdi-car', 'mdi-bus', 'mdi-lightbulb', 'mdi-water', 'mdi-phone',
  'mdi-medical-bag', 'mdi-school', 'mdi-movie', 'mdi-gamepad-variant', 'mdi-airplane', 'mdi-gift',
  'mdi-shopping', 'mdi-paw', 'mdi-dumbbell', 'mdi-tag',
]

export const CATEGORY_COLORS = [
  '#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3', '#00BCD4', '#009688',
  '#4CAF50', '#8BC34A', '#FFC107', '#FF9800', '#795548', '#607D8B',
]

export const DEFAULT_ICON = CATEGORY_ICONS[CATEGORY_ICONS.length - 1]!
export const DEFAULT_COLOR = CATEGORY_COLORS[5]!

export const normalizeName = (name: string): string => name.trim()

export function validateCategoryName(
  name: string,
  existing: Pick<Category & { id: string }, 'id' | 'name' | 'active'>[],
  ignoreId?: string,
): string | null {
  const n = normalizeName(name).toLowerCase()
  if (!n) return 'Name is required.'
  const dup = existing.some((c) => c.active && c.id !== ignoreId && normalizeName(c.name).toLowerCase() === n)
  return dup ? 'A category with this name already exists.' : null
}
