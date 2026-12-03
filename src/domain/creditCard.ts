import type { CreditCard } from '@shared/types'
import { parseCents } from '@/domain/money'

export type CreditCardInput = Pick<CreditCard, 'name' | 'bank' | 'last4' | 'closingDay' | 'dueDay' | 'creditLimit'>
export type CreditCardRawInput = { [K in keyof CreditCardInput]: string }
export type CreditCardErrors = Partial<Record<keyof CreditCardInput, string>>
export type CreditCardValidation = { ok: true; value: CreditCardInput } | { ok: false; errors: CreditCardErrors }

const parseDay = (text: string): number | null => {
  const t = text.trim()
  if (!/^\d{1,2}$/.test(t)) return null
  const n = Number(t)
  return n >= 1 && n <= 31 ? n : null
}

export function validateCreditCardInput(raw: CreditCardRawInput): CreditCardValidation {
  const errors: CreditCardErrors = {}
  const name = raw.name.trim()
  const bank = raw.bank.trim()
  const closingDay = parseDay(raw.closingDay)
  const dueDay = parseDay(raw.dueDay)
  const creditLimit = parseCents(raw.creditLimit)
  if (!name) errors.name = 'Name is required.'
  if (!bank) errors.bank = 'Bank is required.'
  if (!/^\d{4}$/.test(raw.last4)) errors.last4 = 'Enter exactly 4 digits.'
  if (closingDay === null) errors.closingDay = 'Enter a day from 1 to 31.'
  if (dueDay === null) errors.dueDay = 'Enter a day from 1 to 31.'
  if (creditLimit === null) errors.creditLimit = 'Enter a valid amount with up to 2 decimals.'
  if (Object.keys(errors).length) return { ok: false, errors }
  return { ok: true, value: { name, bank, last4: raw.last4, closingDay: closingDay!, dueDay: dueDay!, creditLimit: creditLimit! } }
}
