import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocFromServer, getDocs, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { createFirebaseInstallmentPaymentService } from '../src/services/firebaseInstallmentPaymentService'
import { createFirebaseExpenseApprovalService } from '../src/services/firebaseExpenseApprovalService'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con-installment-payments',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const E = (id: string) => `users/A/expenses/${id}`
const M = 'users/A/monthlyBudgets/2026-12'
const P = 'users/A/creditCards/k1/installmentPlans/p1'
const S = 'users/A/creditCards/k1/monthlyStatements/2026-12'
const item = { itemId: 'installment', description: 'Laptop', quantity: 1, unitAmount: 50000, amount: 50000, categoryId: 'inst', aiConfidence: 1 }
const installmentExpense = (o: Record<string, unknown> = {}) => ({
  status: 'APPROVED', source: 'INSTALLMENT', merchant: 'Laptop', date: '2026-12-08', monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CASH', creditCardId: null, installmentPlanId: 'p1', totalAmount: 50000, items: [item], approvedAt: null, ...o,
})
const plan = (o: Record<string, unknown> = {}) => ({
  description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'inst', active: true, lastProcessedMonth: null, ...o,
})
const catRow = (id: string, allocatedAmount: number, spentAmount = 0, extra = {}) =>
  ({ categoryId: id, allocatedAmount, spentAmount, remainingAmount: allocatedAmount - spentAmount, flag: 'GREEN', ...extra })
const base: Record<string, object> = {
  'users/A/categories/inst': { name: 'Installments', icon: 'mdi-tag', color: '#000', active: true, isInstallment: true },
  [P]: plan(),
  [M]: { month: '2026-12', totalAllocated: 200000, totalSpent: 10000, statusFlag: 'GREEN' },
  [`${M}/categories/inst`]: catRow('inst', 100000, 0, { installmentsAmount: 50000, remainingAmount: 50000 }),
}
const seed = (docs: Record<string, object> = base) => env.withSecurityRulesDisabled(async (c) => {
  for (const [p, d] of Object.entries(docs)) await setDoc(doc(c.firestore(), p), d)
})
const read = async (p: string) => {
  let data: Record<string, any> | undefined
  await env.withSecurityRulesDisabled(async (c) => { data = (await getDocFromServer(doc(c.firestore(), p))).data() })
  return data
}
const owner = () => env.authenticatedContext('A').firestore()
const pay = (o: Record<string, unknown> = {}, db: unknown = owner()) =>
  createFirebaseInstallmentPaymentService(db as Firestore).pay('A', {
    cardId: 'k1', planId: 'p1', amount: 50000, date: '2026-12-08', monthKey: '2026-12', paymentMethod: 'CASH', ...o,
  } as never)
const expensesCount = async () => {
  let n = 0
  await env.withSecurityRulesDisabled(async (c) => { n = (await getDocs(collection(c.firestore(), 'users/A/expenses'))).size })
  return n
}

describe('installment expense rules', () => {
  it.each(['CASH', 'DEBIT_CARD'])('allows the owner to create a valid %s installment expense', async (paymentMethod) => {
    await assertSucceeds(setDoc(doc(owner(), E('e1')), installmentExpense({ paymentMethod })))
  })

  it.each([
    ['CREDIT_CARD payment', { paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' }],
    ['a card id', { creditCardId: 'k1' }],
    ['no plan id', { installmentPlanId: null }],
    ['DRAFT status', { status: 'DRAFT' }],
    ['no payment method', { paymentMethod: null }],
  ])('denies an installment expense with %s', async (_n, over) => {
    await assertFails(setDoc(doc(owner(), E('e1')), installmentExpense(over)))
  })

  it('denies updating or deleting an APPROVED installment expense', async () => {
    await seed({ [E('e1')]: installmentExpense() })
    await assertFails(updateDoc(doc(owner(), E('e1')), { totalAmount: 1 }))
    await assertFails(deleteDoc(doc(owner(), E('e1'))))
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s', async (_n, ctx) => {
      await seed({ [E('e1')]: installmentExpense() })
      const db = ctx().firestore()
      await assertFails(getDoc(doc(db, E('e1'))))
      await assertFails(setDoc(doc(db, E('e2')), installmentExpense()))
    })
})

describe('pay installment transaction (emulator)', () => {
  it('creates the expense and deducts from the category and month', async () => {
    await seed()
    const id = await pay()
    expect(await read(E(id))).toMatchObject({
      status: 'APPROVED', source: 'INSTALLMENT', installmentPlanId: 'p1', paymentMethod: 'CASH', totalAmount: 50000, monthKey: '2026-12', creditCardId: null,
    })
    expect((await read(E(id)))?.approvedAt).toBeTruthy()
    expect(await read(`${M}/categories/inst`)).toMatchObject({ spentAmount: 50000, installmentsAmount: 0, remainingAmount: 50000, flag: 'GREEN' })
    expect(await read(M)).toMatchObject({ totalSpent: 60000, statusFlag: 'GREEN' })
  })

  it('leaves card statements and the plan schedule alone for a debit payment', async () => {
    await seed()
    await pay({ paymentMethod: 'DEBIT_CARD' })
    expect(await read(S)).toBeUndefined()
    expect(await read(P)).toMatchObject({ remainingMonths: 12, lastProcessedMonth: null, active: true })
  })

  it('floors the released reservation at zero for a larger payment', async () => {
    await seed()
    await pay({ amount: 70000 })
    expect(await read(`${M}/categories/inst`)).toMatchObject({ spentAmount: 70000, installmentsAmount: 0 })
  })

  it.each([
    ['budget missing', () => { const { [M]: _m, ...rest } = base; return Object.fromEntries(Object.entries(rest).filter(([k]) => !k.startsWith(M))) }, 'BUDGET_MISSING'],
    ['category row missing', () => { const { [`${M}/categories/inst`]: _r, ...rest } = base; return rest }, 'CATEGORY_MISSING'],
    ['plan inactive', () => ({ ...base, [P]: plan({ active: false }) }), 'PLAN_INACTIVE'],
    ['category not flagged', () => ({ ...base, 'users/A/categories/inst': { name: 'X', active: true, isInstallment: false } }), 'CATEGORY_NOT_INSTALLMENT'],
  ])('fails atomically: %s', async (_n, docs, code) => {
    await seed(docs())
    await expect(pay()).rejects.toMatchObject({ code })
    expect(await expensesCount()).toBe(0)
    expect((await read(M))?.totalSpent ?? 10000).toBe(10000)
  })

  it('fails when the plan does not exist', async () => {
    await seed({ [M]: base[M]!, [`${M}/categories/inst`]: base[`${M}/categories/inst`]! })
    await expect(pay()).rejects.toMatchObject({ code: 'PLAN_INACTIVE' })
    expect(await expensesCount()).toBe(0)
  })

  it('rejects a credit card payload with no changes', async () => {
    await seed()
    await expect(pay({ paymentMethod: 'CREDIT_CARD' })).rejects.toBeTruthy()
    expect(await expensesCount()).toBe(0)
  })

  it('is denied for another user', async () => {
    await seed()
    await expect(pay({}, env.authenticatedContext('B').firestore())).rejects.toBeTruthy()
    expect(await expensesCount()).toBe(0)
  })
})

describe('approveExpense with installment categories (emulator)', () => {
  it('rejects a regular draft using an installment category and changes nothing', async () => {
    await seed({
      ...base,
      [E('d1')]: { status: 'DRAFT', source: 'MANUAL', merchant: 'S', date: '2026-12-01', monthKey: '2026-12', receiptImageUrl: null, paymentMethod: 'CASH', creditCardId: null, totalAmount: 1000, approvedAt: null, items: [{ ...item, amount: 1000, unitAmount: 1000 }] },
    })
    await expect(createFirebaseExpenseApprovalService(owner() as unknown as Firestore).approve('A', 'd1')).rejects.toMatchObject({ code: 'INSTALLMENT_CATEGORY' })
    expect((await read(E('d1')))?.status).toBe('DRAFT')
    expect(await read(`${M}/categories/inst`)).toMatchObject({ spentAmount: 0 })
    expect((await read(M))?.totalSpent).toBe(10000)
  })
})
