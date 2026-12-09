import type { Category } from '@shared/types'

export const CATEGORY_ICONS = [
  'mdi-food', 'mdi-cart', 'mdi-home', 'mdi-car', 'mdi-bus', 'mdi-lightbulb', 'mdi-water', 'mdi-phone',
  'mdi-medical-bag', 'mdi-school', 'mdi-movie', 'mdi-gamepad-variant', 'mdi-airplane', 'mdi-gift',
  'mdi-shopping', 'mdi-paw', 'mdi-dumbbell', 'mdi-tag',
]

export const CATEGORY_COLORS = [
  { name: 'Red', value: '#F44336' }, { name: 'Pink', value: '#E91E63' }, { name: 'Purple', value: '#9C27B0' },
  { name: 'Deep purple', value: '#673AB7' }, { name: 'Indigo', value: '#3F51B5' }, { name: 'Blue', value: '#2196F3' },
  { name: 'Cyan', value: '#00BCD4' }, { name: 'Teal', value: '#009688' }, { name: 'Green', value: '#4CAF50' },
  { name: 'Light green', value: '#8BC34A' }, { name: 'Amber', value: '#FFC107' }, { name: 'Orange', value: '#FF9800' },
  { name: 'Brown', value: '#795548' }, { name: 'Blue grey', value: '#607D8B' },
]

export const colorName = (value: string): string =>
  CATEGORY_COLORS.find((c) => c.value.toLowerCase() === value.toLowerCase())?.name ?? ''

export const DEFAULT_ICON = CATEGORY_ICONS[CATEGORY_ICONS.length - 1]!
export const DEFAULT_COLOR = CATEGORY_COLORS[5]!.value

export const isInstallmentCategory = (c: Pick<Category, 'isInstallment'> | undefined): boolean => c?.isInstallment === true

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
