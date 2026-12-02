export const MAX_CENTS = 9_999_999_999

const AMOUNT = /^(\d*)(?:\.(\d{0,2}))?$/

export function parseCents(text: string): number | null {
  const m = AMOUNT.exec(text.trim())
  if (!m || (!m[1] && !m[2])) return null
  const cents = Number(m[1] || '0') * 100 + Number((m[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(cents) && cents <= MAX_CENTS ? cents : null
}

export function formatCents(cents: number, separators = true): string {
  const whole = String(Math.floor(cents / 100))
  const frac = String(cents % 100).padStart(2, '0')
  return `${separators ? whole.replace(/\B(?=(\d{3})+$)/g, ',') : whole}.${frac}`
}

export const sumCents = (values: number[]): number => values.reduce((a, b) => a + b, 0)
