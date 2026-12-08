import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc, type Firestore } from 'firebase/firestore'
import { createFirebaseMonthlyBudgetService } from '../src/services/firebaseMonthlyBudgetService'
import { CategoryHasSpendingError, MonthExistsError, MonthHasSpendingError, SourceMonthNotFoundError, type MonthSource } from '../src/services/monthlyBudgetService'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con-monthly',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const month = { month: '2026-12', totalAllocated: 100, totalSpent: 0, statusFlag: 'GREEN' }
const cat = { categoryId: 'c1', allocatedAmount: 100, spentAmount: 0, remainingAmount: 100, flag: 'GREEN' }

describe('monthlyBudgets access', () => {
  it('allows the owner', async () => {
    const db = env.authenticatedContext('A').firestore()
    await assertSucceeds(setDoc(doc(db, 'users/A/monthlyBudgets/2026-12'), month))
    await assertSucceeds(setDoc(doc(db, 'users/A/monthlyBudgets/2026-12/categories/c1'), cat))
    await assertSucceeds(getDoc(doc(db, 'users/A/monthlyBudgets/2026-12/categories/c1')))
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s', async (_n, ctx) => {
      await env.withSecurityRulesDisabled(async (c) => {
        await setDoc(doc(c.firestore(), 'users/A/monthlyBudgets/2026-12'), month)
        await setDoc(doc(c.firestore(), 'users/A/monthlyBudgets/2026-12/categories/c1'), cat)
      })
      const db = ctx().firestore()
      await assertFails(getDoc(doc(db, 'users/A/monthlyBudgets/2026-12')))
      await assertFails(setDoc(doc(db, 'users/A/monthlyBudgets/2026-12'), month))
      await assertFails(getDoc(doc(db, 'users/A/monthlyBudgets/2026-12/categories/c1')))
      await assertFails(setDoc(doc(db, 'users/A/monthlyBudgets/2026-12/categories/c1'), cat))
      await assertFails(deleteDoc(doc(db, 'users/A/monthlyBudgets/2026-12/categories/c1')))
      await assertFails(deleteDoc(doc(db, 'users/A/monthlyBudgets/2026-12')))
    })

  it('lets the owner delete a month and its categories', async () => {
    const db = env.authenticatedContext('A').firestore()
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'users/A/monthlyBudgets/2026-12'), month)
      await setDoc(doc(c.firestore(), 'users/A/monthlyBudgets/2026-12/categories/c1'), cat)
    })
    await assertSucceeds(deleteDoc(doc(db, 'users/A/monthlyBudgets/2026-12/categories/c1')))
    await assertSucceeds(deleteDoc(doc(db, 'users/A/monthlyBudgets/2026-12')))
  })
})

describe('firebaseMonthlyBudgetService', () => {
  const setup = () => {
    const db = env.authenticatedContext('u1').firestore() as unknown as Firestore
    return { db, svc: createFirebaseMonthlyBudgetService(db) }
  }
  const read = async (db: Firestore, m: string) => ({
    month: (await getDoc(doc(db, `users/u1/monthlyBudgets/${m}`))).data(),
    cats: Object.fromEntries((await getDocs(collection(db, `users/u1/monthlyBudgets/${m}/categories`))).docs.map((d) => [d.id, d.data()])),
  })
  const rows = [{ categoryId: 'rent', defaultAmount: 1500000 }, { categoryId: 'food', defaultAmount: 450050 }]

  it('creates from a template with the exact stored shape', async () => {
    const { db, svc } = setup()
    await svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows })
    const r = await read(db, '2026-12')
    expect(r.month).toEqual({ month: '2026-12', totalAllocated: 1950050, totalSpent: 0, statusFlag: 'GREEN' })
    expect(r.cats.rent).toEqual({ categoryId: 'rent', allocatedAmount: 1500000, spentAmount: 0, remainingAmount: 1500000, flag: 'GREEN' })
    expect(Object.keys(r.cats.food!).sort()).toEqual(['allocatedAmount', 'categoryId', 'flag', 'remainingAmount', 'spentAmount'])
  })

  it('creates a blank month with no categories', async () => {
    const { db, svc } = setup()
    await svc.createMonth('u1', '2027-01', { kind: 'blank' })
    const r = await read(db, '2027-01')
    expect(r.month).toEqual({ month: '2027-01', totalAllocated: 0, totalSpent: 0, statusFlag: 'GREEN' })
    expect(r.cats).toEqual({})
  })

  it('clones allocations and resets spending, leaving the source unchanged', async () => {
    const { db, svc } = setup()
    await env.withSecurityRulesDisabled(async (c) => {
      const f = c.firestore()
      await setDoc(doc(f, 'users/u1/monthlyBudgets/2026-11'), { month: '2026-11', totalAllocated: 1950050, totalSpent: 1700000, statusFlag: 'YELLOW' })
      await setDoc(doc(f, 'users/u1/monthlyBudgets/2026-11/categories/rent'), { categoryId: 'rent', allocatedAmount: 1500000, spentAmount: 1500000, remainingAmount: 0, flag: 'RED' })
      await setDoc(doc(f, 'users/u1/monthlyBudgets/2026-11/categories/food'), { categoryId: 'food', allocatedAmount: 450050, spentAmount: 200000, remainingAmount: 250050, flag: 'GREEN' })
    })
    const before = await read(db, '2026-11')
    await svc.createMonth('u1', '2026-12', { kind: 'clone', from: '2026-11' })
    const r = await read(db, '2026-12')
    expect(r.month).toEqual({ month: '2026-12', totalAllocated: 1950050, totalSpent: 0, statusFlag: 'GREEN' })
    expect(r.cats.rent).toMatchObject({ allocatedAmount: 1500000, spentAmount: 0, remainingAmount: 1500000, flag: 'GREEN' })
    expect(await read(db, '2026-11')).toEqual(before)
  })

  it('rejects cloning a missing month and writes nothing', async () => {
    const { db, svc } = setup()
    await expect(svc.createMonth('u1', '2026-12', { kind: 'clone', from: '2026-05' })).rejects.toBeInstanceOf(SourceMonthNotFoundError)
    expect((await read(db, '2026-12')).month).toBeUndefined()
  })

  it.each<[string, MonthSource]>([
    ['template', { kind: 'template', categories: [{ categoryId: 'x', defaultAmount: 1 }] }],
    ['blank', { kind: 'blank' }],
  ])('rejects a duplicate month (%s) leaving it unchanged', async (_n, source) => {
    const { db, svc } = setup()
    await svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows })
    const before = await read(db, '2026-12')
    await expect(svc.createMonth('u1', '2026-12', source)).rejects.toBeInstanceOf(MonthExistsError)
    expect(await read(db, '2026-12')).toEqual(before)
  })

  it('lets exactly one of two concurrent creations win', async () => {
    const { db, svc } = setup()
    const results = await Promise.allSettled([
      svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows }),
      svc.createMonth('u1', '2026-12', { kind: 'template', categories: [{ categoryId: 'a', defaultAmount: 5 }] }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect(rejected.reason).toBeInstanceOf(MonthExistsError)
    const r = await read(db, '2026-12')
    expect(Object.keys(r.cats).length).toBe(r.month!.totalAllocated === 1950050 ? 2 : 1)
  })

  it('leaves no partial month when a write is denied', async () => {
    const other = env.authenticatedContext('other').firestore() as unknown as Firestore
    const svc = createFirebaseMonthlyBudgetService(other)
    await expect(svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows })).rejects.toBeTruthy()
    await env.withSecurityRulesDisabled(async (c) => {
      expect((await getDoc(doc(c.firestore(), 'users/u1/monthlyBudgets/2026-12'))).exists()).toBe(false)
      expect((await getDocs(collection(c.firestore(), 'users/u1/monthlyBudgets/2026-12/categories'))).size).toBe(0)
    })
  })

  it('recomputes on allocation edit, add and remove, keeping totalSpent', async () => {
    const { db, svc } = setup()
    await svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows })
    await setDoc(doc(db, 'users/u1/monthlyBudgets/2026-12/categories/food'), { categoryId: 'food', allocatedAmount: 450050, spentAmount: 100000, remainingAmount: 350050, flag: 'GREEN' })
    await setDoc(doc(db, 'users/u1/monthlyBudgets/2026-12'), { month: '2026-12', totalAllocated: 1950050, totalSpent: 100000, statusFlag: 'GREEN' })

    await svc.setAllocation('u1', '2026-12', 'food', 500000)
    let r = await read(db, '2026-12')
    expect(r.cats.food).toMatchObject({ allocatedAmount: 500000, remainingAmount: 400000, flag: 'GREEN' })
    expect(r.month).toMatchObject({ totalAllocated: 2000000, totalSpent: 100000 })

    await svc.setAllocation('u1', '2026-12', 'food', 90000)
    r = await read(db, '2026-12')
    expect(r.cats.food).toMatchObject({ remainingAmount: -10000, flag: 'RED' })

    await svc.addCategory('u1', '2026-12', 'gym', 5000)
    r = await read(db, '2026-12')
    expect(r.cats.gym).toMatchObject({ allocatedAmount: 5000, spentAmount: 0, remainingAmount: 5000 })
    expect(r.month!.totalAllocated).toBe(1500000 + 90000 + 5000)

    await expect(svc.addCategory('u1', '2026-12', 'gym', 1)).rejects.toThrow()
    await expect(svc.removeCategory('u1', '2026-12', 'food')).rejects.toBeInstanceOf(CategoryHasSpendingError)
    await svc.removeCategory('u1', '2026-12', 'gym')
    r = await read(db, '2026-12')
    expect(r.cats.gym).toBeUndefined()
    expect(r.month!.totalAllocated).toBe(1590000)
  })

  it('never reads or writes expenses', async () => {
    const { db, svc } = setup()
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'users/u1/expenses/e1'), { status: 'DRAFT', totalAmount: 999 })
    })
    await svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows })
    expect((await read(db, '2026-12')).month!.totalSpent).toBe(0)
    expect((await getDoc(doc(db, 'users/u1/expenses/e1'))).data()).toEqual({ status: 'DRAFT', totalAmount: 999 })
  })
  describe('deleteMonth', () => {
    const exists = async (db: Firestore, m: string) => (await getDoc(doc(db, `users/u1/monthlyBudgets/${m}`))).exists()
    const seedExpense = (status: string, monthKey: string) => env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'users/u1/expenses/e1'), { status, monthKey, totalAmount: 999 })
    })

    it('deletes the month and all its category documents', async () => {
      const { db, svc } = setup()
      await svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows })
      await svc.deleteMonth('u1', '2026-12')
      expect(await exists(db, '2026-12')).toBe(false)
      expect((await getDocs(collection(db, 'users/u1/monthlyBudgets/2026-12/categories'))).size).toBe(0)
    })

    it('rejects a month with spending and leaves it unchanged', async () => {
      const { db, svc } = setup()
      await svc.createMonth('u1', '2026-11', { kind: 'template', categories: rows })
      await setDoc(doc(db, 'users/u1/monthlyBudgets/2026-11'), { month: '2026-11', totalAllocated: 1950050, totalSpent: 200000, statusFlag: 'GREEN' })
      const before = await read(db, '2026-11')
      await expect(svc.deleteMonth('u1', '2026-11')).rejects.toBeInstanceOf(MonthHasSpendingError)
      expect(await read(db, '2026-11')).toEqual(before)
    })

    it('rejects a month referenced by an approved expense and leaves both unchanged', async () => {
      const { db, svc } = setup()
      await svc.createMonth('u1', '2026-10', { kind: 'template', categories: rows })
      await seedExpense('APPROVED', '2026-10')
      await expect(svc.deleteMonth('u1', '2026-10')).rejects.toBeInstanceOf(MonthHasSpendingError)
      expect(await exists(db, '2026-10')).toBe(true)
      expect((await getDoc(doc(db, 'users/u1/expenses/e1'))).exists()).toBe(true)
    })

    it('is not blocked by draft expenses and leaves them unchanged', async () => {
      const { db, svc } = setup()
      await svc.createMonth('u1', '2026-12', { kind: 'template', categories: rows })
      await seedExpense('DRAFT', '2026-12')
      await svc.deleteMonth('u1', '2026-12')
      expect(await exists(db, '2026-12')).toBe(false)
      expect((await getDoc(doc(db, 'users/u1/expenses/e1'))).data()).toEqual({ status: 'DRAFT', monthKey: '2026-12', totalAmount: 999 })
    })

    it('is a no-op for an unknown month without throwing', async () => {
      const { svc } = setup()
      await expect(svc.deleteMonth('u1', '2027-01')).resolves.toBeUndefined()
    })
  })
})
