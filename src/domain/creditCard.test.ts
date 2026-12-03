import { describe, expect, it } from 'vitest'
import { validateCreditCardInput } from './creditCard'

const raw = { name: 'Visa Gold', bank: 'BBVA', last4: '4242', closingDay: '15', dueDay: '5', creditLimit: '50000' }
const errorsOf = (patch: Partial<typeof raw>) => {
  const r = validateCreditCardInput({ ...raw, ...patch })
  return r.ok ? {} : r.errors
}

describe('validateCreditCardInput', () => {
  it('returns trimmed text and integer cents for valid input', () => {
    const r = validateCreditCardInput({ ...raw, name: '  Visa Gold  ', bank: '  BBVA ', creditLimit: '1234.56' })
    expect(r).toEqual({ ok: true, value: { name: 'Visa Gold', bank: 'BBVA', last4: '4242', closingDay: 15, dueDay: 5, creditLimit: 123456 } })
  })

  it('stores 50000.00 as 5000000 cents', () => {
    const r = validateCreditCardInput(raw)
    expect(r.ok && r.value.creditLimit).toBe(5000000)
  })

  it.each(['', '   '])('requires name and bank (%j)', (v) => {
    expect(errorsOf({ name: v }).name).toBeTruthy()
    expect(errorsOf({ bank: v }).bank).toBeTruthy()
  })

  it.each(['42a', '123', '12345', '', ' 123'])('rejects last4 %j', (v) => {
    expect(errorsOf({ last4: v }).last4).toBeTruthy()
  })

  it.each(['0', '32', '10.5', 'abc', '', '-1'])('rejects day %j', (v) => {
    expect(errorsOf({ closingDay: v }).closingDay).toBeTruthy()
    expect(errorsOf({ dueDay: v }).dueDay).toBeTruthy()
  })

  it.each(['1', '31'])('accepts boundary day %s', (v) => {
    expect(errorsOf({ closingDay: v, dueDay: v })).toEqual({})
  })

  it.each(['-5', 'abc', '10.123', ''])('rejects limit %j', (v) => {
    expect(errorsOf({ creditLimit: v }).creditLimit).toBeTruthy()
  })

  it('reports every failing field at once', () => {
    expect(Object.keys(errorsOf({ name: '', last4: 'x', dueDay: '0' })).sort()).toEqual(['dueDay', 'last4', 'name'])
  })
})
