import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocFromServer, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { createFirebaseInstallmentPlanService } from '../src/services/firebaseInstallmentPlanService'
import { createFirebaseInstallmentProcessingService } from '../src/services/firebaseInstallmentProcessingService'
import { createFirebaseMonthlyBudgetService } from '../src/services/firebaseMonthlyBudgetService'
import { CategoryHasSpendingError } from '../src/services/monthlyBudgetService'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con-installments',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const P = (id: string) => `users/A/creditCards/k1/installmentPlans/${id}`
const S = 'users/A/creditCards/k1/monthlyStatements/2026-12'
const M = 'users/A/monthlyBudgets/2026-12'
const plan = (o: Record<string, unknown> = {}) => ({
  description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'elec', active: true, lastProcessedMonth: null, ...o,
})
const catRow = (id: string, allocatedAmount: number, spentAmount = 0, extra = {}) =>
  ({ categoryId: id, allocatedAmount, spentAmount, remainingAmount: allocatedAmount - spentAmount, flag: 'GREEN', ...extra })

const seed = (docs: Record<string, object>) => env.withSecurityRulesDisabled(async (c) => {
  for (const [p, d] of Object.entries(docs)) await setDoc(doc(c.firestore(), p), d)
})
const read = async (p: string) => {
  let data: Record<string, any> | undefined
  await env.withSecurityRulesDisabled(async (c) => { data = (await getDocFromServer(doc(c.firestore(), p))).data() })
  return data
}
const run = (month = '2026-12', db: unknown = env.authenticatedContext('A').firestore()) =>
  createFirebaseInstallmentProcessingService(db as Firestore).process('A', 'k1', month)
const budget = { [M]: { month: '2026-12', totalAllocated: 100000, totalSpent: 0, statusFlag: 'GREEN' }, [`${M}/categories/elec`]: catRow('elec', 100000) }

describe('installmentPlans access', () => {
  it('allows the owner to create, update, archive and read', async () => {
    const svc = createFirebaseInstallmentPlanService(env.authenticatedContext('A').firestore() as unknown as Firestore)
    const id = await svc.create('A', 'k1', { ...plan(), createdAt: null } as never)
    await svc.update('A', 'k1', id, { description: 'X' })
    await svc.archive('A', 'k1', id)
    await assertSucceeds(getDoc(doc(env.authenticatedContext('A').firestore(), P(id))))
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s', async (_n, ctx) => {
      await seed({ [P('p1')]: plan() })
      const db = ctx().firestore()
      await assertFails(getDoc(doc(db, P('p1'))))
      await assertFails(setDoc(doc(db, P('p1')), plan()))
      await assertFails(updateDoc(doc(db, P('p1')), { active: false }))
    })
})

describe('processInstallments (emulator)', () => {
  it('creates the statement, decrements the plan and attributes to the category', async () => {
    await seed({ [P('p1')]: plan(), ...budget })
    await run()
    expect(await read(S)).toEqual({ previousRevolvingBalance: 0, currentRevolvingCharges: 0, totalInstallmentsDue: 50000, totalStatementBalance: 50000 })
    expect(await read(P('p1'))).toMatchObject({ remainingMonths: 11, lastProcessedMonth: '2026-12', active: true })
    expect(await read(`${M}/categories/elec`)).toMatchObject({ installmentsAmount: 50000, remainingAmount: 50000, flag: 'GREEN' })
  })

  it('preserves existing statement revolving charges', async () => {
    await seed({ [P('p1')]: plan(), [S]: { previousRevolvingBalance: 0, currentRevolvingCharges: 10000, totalInstallmentsDue: 0, totalStatementBalance: 10000 } })
    await run()
    expect(await read(S)).toMatchObject({ currentRevolvingCharges: 10000, totalInstallmentsDue: 50000, totalStatementBalance: 60000 })
  })

  it('sums several plans and attributes to a shared category', async () => {
    await seed({ [P('p1')]: plan(), [P('p2')]: plan({ monthlyAmount: 20000, totalAmount: 240000 }), ...budget })
    await run()
    expect((await read(S))?.totalInstallmentsDue).toBe(70000)
    expect((await read(`${M}/categories/elec`))?.installmentsAmount).toBe(70000)
  })

  it('deactivates a plan at zero and charges the final remainder', async () => {
    await seed({ [P('p1')]: plan({ totalAmount: 100000, totalMonths: 3, monthlyAmount: 33333, remainingMonths: 1, lastProcessedMonth: '2026-11' }) })
    await run()
    expect((await read(S))?.totalInstallmentsDue).toBe(33334)
    expect(await read(P('p1'))).toMatchObject({ remainingMonths: 0, active: false })
    await run('2027-01')
    expect(await read('users/A/creditCards/k1/monthlyStatements/2027-01')).toBeUndefined()
  })

  it('is idempotent for the same month', async () => {
    await seed({ [P('p1')]: plan(), ...budget })
    await run(); await run()
    expect((await read(S))?.totalInstallmentsDue).toBe(50000)
    expect(await read(P('p1'))).toMatchObject({ remainingMonths: 11 })
    expect((await read(`${M}/categories/elec`))?.installmentsAmount).toBe(50000)
  })

  it('ignores inactive plans and writes nothing for a card without plans', async () => {
    await seed({ [P('p1')]: plan({ active: false }) })
    await run()
    expect(await read(S)).toBeUndefined()
    expect(await read(P('p1'))).toMatchObject({ remainingMonths: 12, lastProcessedMonth: null })
  })

  it('leaves expenses and revolving charges untouched', async () => {
    await seed({ 'users/A/expenses/d1': { status: 'DRAFT', monthKey: '2026-12', totalAmount: 100 }, [S]: { previousRevolvingBalance: 5, currentRevolvingCharges: 7, totalInstallmentsDue: 0, totalStatementBalance: 12 }, [P('p1')]: plan() })
    await run()
    expect(await read('users/A/expenses/d1')).toEqual({ status: 'DRAFT', monthKey: '2026-12', totalAmount: 100 })
    expect(await read(S)).toMatchObject({ previousRevolvingBalance: 5, currentRevolvingCharges: 7 })
  })

  it('skips attribution when the budget or row is missing, without creating budgets', async () => {
    await seed({ [P('p1')]: plan() })
    await run()
    expect(await read(M)).toBeUndefined()
    expect((await read(S))?.totalInstallmentsDue).toBe(50000)
    await seed({ [M]: budget[M] })
    await run('2027-01')
    expect(await read(`${M}/categories/elec`)).toBeUndefined()
  })

  it('turns the category RED when the obligation exceeds the allocation', async () => {
    await seed({ [P('p1')]: plan(), [M]: budget[M], [`${M}/categories/elec`]: catRow('elec', 40000) })
    await run()
    expect(await read(`${M}/categories/elec`)).toMatchObject({ remainingAmount: -10000, flag: 'RED' })
  })

  it('is all-or-nothing when a write is denied', async () => {
    await seed({ [P('p1')]: plan(), ...budget })
    await expect(run('2026-12', env.authenticatedContext('B').firestore())).rejects.toBeTruthy()
    expect(await read(S)).toBeUndefined()
    expect(await read(P('p1'))).toMatchObject({ remainingMonths: 12 })
  })
})

describe('removing a category row with installments', () => {
  it('is rejected', async () => {
    await seed({ ...budget, [`${M}/categories/elec`]: catRow('elec', 100000, 0, { installmentsAmount: 50000 }) })
    const svc = createFirebaseMonthlyBudgetService(env.authenticatedContext('A').firestore() as unknown as Firestore)
    await expect(svc.removeCategory('A', '2026-12', 'elec')).rejects.toBeInstanceOf(CategoryHasSpendingError)
  })
})
