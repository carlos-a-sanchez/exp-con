import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, getDocFromServer, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { createFirebaseExpenseApprovalService } from '../src/services/firebaseExpenseApprovalService'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const item = (itemId: string, amount: number, categoryId: string) => ({ itemId, description: itemId, quantity: 1, unitAmount: amount, amount, categoryId, aiConfidence: 1 })
const expense = (over: Record<string, unknown> = {}) => ({
  status: 'DRAFT', source: 'AI', merchant: 'S', date: '2026-12-01', monthKey: '2026-12', receiptImageUrl: null,
  paymentMethod: 'CASH', creditCardId: null, totalAmount: 5000, approvedAt: null,
  items: [item('1', 1250, 'A'), item('2', 750, 'A'), item('3', 3000, 'B')], ...over,
})
const E = 'users/A/expenses/d1'
const M = 'users/A/monthlyBudgets/2026-12'
const S = 'users/A/creditCards/k1/monthlyStatements/2026-12'
const month = { month: '2026-12', totalAllocated: 14000, totalSpent: 14000 - 9000, statusFlag: 'GREEN' }
const cat = (id: string, allocatedAmount: number, spentAmount: number) => ({ categoryId: id, allocatedAmount, spentAmount, remainingAmount: allocatedAmount - spentAmount, flag: 'GREEN' })

const seed = (exp = expense(), extra: Record<string, unknown> = {}) => env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore()
  await setDoc(doc(db, E), exp)
  await setDoc(doc(db, M), month)
  await setDoc(doc(db, `${M}/categories/A`), cat('A', 10000, 0))
  await setDoc(doc(db, `${M}/categories/B`), cat('B', 4000, 500))
  for (const [p, d] of Object.entries(extra)) await setDoc(doc(db, p), d as object)
})
const read = async (p: string) => {
  let data: Record<string, any> | undefined
  await env.withSecurityRulesDisabled(async (c) => { data = (await getDocFromServer(doc(c.firestore(), p))).data() })
  return data
}
const approve = (uid = 'A', db: unknown = env.authenticatedContext('A').firestore()) => createFirebaseExpenseApprovalService(db as Firestore).approve(uid, 'd1')

describe('approveExpense (emulator)', () => {
  it('applies per-item category deduction, month totals and status atomically', async () => {
    await seed()
    await approve()
    expect(await read(`${M}/categories/A`)).toMatchObject({ spentAmount: 2000, remainingAmount: 8000, flag: 'GREEN' })
    expect(await read(`${M}/categories/B`)).toMatchObject({ spentAmount: 3500, remainingAmount: 500, flag: 'YELLOW' })
    expect(await read(M)).toMatchObject({ totalSpent: 5000 + 5000, statusFlag: 'GREEN' })
    const e = await read(E)
    expect(e).toMatchObject({ status: 'APPROVED' })
    expect(e?.approvedAt).toBeTruthy()
  })

  it('credit card: increments existing statement', async () => {
    await seed(expense({ paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' }), {
      'users/A/creditCards/k1': { name: 'Visa' },
      [S]: { previousRevolvingBalance: 100, currentRevolvingCharges: 10000, totalInstallmentsDue: 0, totalStatementBalance: 12000 },
    })
    await approve()
    expect(await read(S)).toEqual({ previousRevolvingBalance: 100, currentRevolvingCharges: 15000, totalInstallmentsDue: 0, totalStatementBalance: 17000 })
  })

  it('credit card: creates the first statement of the month', async () => {
    await seed(expense({ paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' }), { 'users/A/creditCards/k1': { name: 'Visa' } })
    await approve()
    expect(await read(S)).toEqual({ previousRevolvingBalance: 0, currentRevolvingCharges: 5000, totalInstallmentsDue: 0, totalStatementBalance: 5000 })
  })

  it.each(['CASH', 'DEBIT_CARD'])('%s leaves card statements alone', async (paymentMethod) => {
    await seed(expense({ paymentMethod }), { 'users/A/creditCards/k1': { name: 'Visa' } })
    await approve()
    expect(await read(S)).toBeUndefined()
  })

  const untouched = async () => {
    expect(await read(E)).toMatchObject({ status: 'DRAFT', approvedAt: null })
    expect(await read(M)).toEqual(month)
    expect(await read(`${M}/categories/A`)).toEqual(cat('A', 10000, 0))
    expect(await read(`${M}/categories/B`)).toEqual(cat('B', 4000, 500))
  }

  it('missing month writes nothing', async () => {
    await seed(expense({ monthKey: '2026-11', date: '2026-11-01' }))
    await expect(approve()).rejects.toMatchObject({ code: 'BUDGET_MISSING' })
    await untouched()
  })

  it('missing category row writes nothing', async () => {
    await seed(expense({ items: [item('1', 1250, 'A'), item('3', 3000, 'Z')] }))
    await expect(approve()).rejects.toMatchObject({ code: 'CATEGORY_MISSING', categoryId: 'Z' })
    await untouched()
  })

  it('missing card writes nothing', async () => {
    await seed(expense({ paymentMethod: 'CREDIT_CARD', creditCardId: 'gone' }))
    await expect(approve()).rejects.toMatchObject({ code: 'CARD_MISSING' })
    await untouched()
  })

  it('re-approval and concurrent double approval change balances once', async () => {
    await seed()
    const results = await Promise.allSettled([approve(), approve()])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    await expect(approve()).rejects.toMatchObject({ code: 'ALREADY_APPROVED' })
    expect(await read(M)).toMatchObject({ totalSpent: 10000 })
    expect(await read(`${M}/categories/B`)).toMatchObject({ spentAmount: 3500 })
  })
})

describe('approved expenses and access rules', () => {
  it('denies update and delete of an APPROVED expense but allows DRAFT edits', async () => {
    await seed()
    const db = env.authenticatedContext('A').firestore()
    await assertSucceeds(updateDoc(doc(db, E), { merchant: 'Edited' }))
    await approve()
    await assertFails(updateDoc(doc(db, E), { merchant: 'Hack' }))
    await assertFails(deleteDoc(doc(db, E)))
    await assertSucceeds(getDoc(doc(db, E)))
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies approval and balance writes for %s', async (_n, ctx) => {
      await seed(expense({ paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' }), { 'users/A/creditCards/k1': { name: 'Visa' } })
      const db = ctx().firestore()
      await expect(approve('A', db)).rejects.toBeTruthy()
      await assertFails(updateDoc(doc(db, `${M}/categories/A`), { spentAmount: 1 }))
      await assertFails(updateDoc(doc(db, M), { totalSpent: 1 }))
      await assertFails(setDoc(doc(db, S), { currentRevolvingCharges: 1 }))
      expect(await read(E)).toMatchObject({ status: 'DRAFT' })
    })
})

describe('approved expense data validity', () => {
  const approved = (over: Record<string, unknown> = {}) => expense({ status: 'APPROVED', ...over })

  it.each([['AI'], ['MANUAL']])('allows a valid %s approval and a valid APPROVED create', async (source) => {
    await seed(expense({ source }))
    await approve()
    expect(await read(E)).toMatchObject({ status: 'APPROVED', source })
    const db = env.authenticatedContext('A').firestore()
    await assertSucceeds(setDoc(doc(db, 'users/A/expenses/d2'), approved({ source })))
  })

  it.each([
    ['zero items', { items: [], totalAmount: 0 }],
    ['no payment method', { paymentMethod: null }],
    ['an invalid payment method', { paymentMethod: 'CHEQUE' }],
  ])('denies an APPROVED write with %s', async (_n, over) => {
    await seed(expense({ source: 'MANUAL', ...over }))
    const db = env.authenticatedContext('A').firestore()
    await assertFails(setDoc(doc(db, 'users/A/expenses/d2'), approved({ source: 'MANUAL', ...over })))
    await assertFails(updateDoc(doc(db, E), { status: 'APPROVED' }))
    expect(await read(E)).toMatchObject({ status: 'DRAFT' })
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s creating an APPROVED expense', async (_n, ctx) => {
      await assertFails(setDoc(doc(ctx().firestore(), 'users/A/expenses/d2'), approved()))
    })
})

describe('manual drafts', () => {
  const manual = expense({ source: 'MANUAL', merchant: '', items: [], totalAmount: 0, paymentMethod: null })

  it('owner can create an empty manual DRAFT without touching balances', async () => {
    await seed()
    const db = env.authenticatedContext('A').firestore()
    await assertSucceeds(setDoc(doc(db, 'users/A/expenses/m1'), manual))
    expect(await read(M)).toEqual(month)
    expect(await read(`${M}/categories/A`)).toEqual(cat('A', 10000, 0))
  })

  it('denies other users and unauthenticated clients creating or reading it', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'users/A/expenses/m1'), manual))
    for (const ctx of [env.authenticatedContext('B'), env.unauthenticatedContext()]) {
      const db = ctx.firestore()
      await assertFails(getDoc(doc(db, 'users/A/expenses/m1')))
      await assertFails(setDoc(doc(db, 'users/A/expenses/m2'), manual))
    }
  })

  it('approving a manual draft deducts each item from its own category in integer cents', async () => {
    await seed(expense({ source: 'MANUAL' }))
    await approve()
    expect((await read(`${M}/categories/A`))?.spentAmount).toBe(2000)
    expect((await read(`${M}/categories/B`))?.spentAmount).toBe(3500)
    expect(await read(E)).toMatchObject({ status: 'APPROVED', source: 'MANUAL' })
  })
})
