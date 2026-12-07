import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const item = { itemId: 'a', description: 'Milk', quantity: 1, unitAmount: 1250, amount: 1250, categoryId: null, aiConfidence: 0.9 }
const draft = { status: 'DRAFT', source: 'AI', merchant: 'Store', date: '2026-11-30', monthKey: '2026-11', totalAmount: 1250, items: [item], paymentMethod: null, creditCardId: null }
const path = 'users/A/expenses/d1'
const budget = 'users/A/monthlyBudgets/2026-11'
const statement = 'users/A/creditCards/k1/monthlyStatements/2026-11'
const budgetDoc = { month: '2026-11', totalAllocated: 10000, totalSpent: 500, statusFlag: 'GREEN' }
const statementDoc = { currentRevolvingCharges: 700 }

const seed = () => env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore()
  await setDoc(doc(db, path), draft)
  await setDoc(doc(db, budget), budgetDoc)
  await setDoc(doc(db, statement), statementDoc)
})

describe('draft expenses access', () => {
  it('owner can list, read, edit and delete a draft', async () => {
    await seed()
    const db = env.authenticatedContext('A').firestore()
    const snap = await assertSucceeds(getDocs(query(collection(db, 'users/A/expenses'), where('status', '==', 'DRAFT'))))
    expect(snap.size).toBe(1)
    await assertSucceeds(getDoc(doc(db, path)))
    await assertSucceeds(updateDoc(doc(db, path), { merchant: 'Other', items: [{ ...item, categoryId: 'c1', amount: 1010 }], totalAmount: 1010, paymentMethod: 'CASH' }))
    await assertSucceeds(deleteDoc(doc(db, path)))
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s', async (_n, ctx) => {
      await seed()
      const db = ctx().firestore()
      await assertFails(getDoc(doc(db, path)))
      await assertFails(getDocs(query(collection(db, 'users/A/expenses'), where('status', '==', 'DRAFT'))))
      await assertFails(updateDoc(doc(db, path), { merchant: 'x' }))
      await assertFails(deleteDoc(doc(db, path)))
      await assertFails(setDoc(doc(db, 'users/A/expenses/d2'), draft))
    })
})

describe('draft edits do not affect balances', () => {
  it('leaves monthly budget and card statement documents untouched', async () => {
    await seed()
    const db = env.authenticatedContext('A').firestore()
    await assertSucceeds(updateDoc(doc(db, path), { items: [{ ...item, amount: 1 }], totalAmount: 1, paymentMethod: 'CREDIT_CARD', creditCardId: 'k1' }))
    await env.withSecurityRulesDisabled(async (c) => {
      expect((await getDoc(doc(c.firestore(), budget))).data()).toEqual(budgetDoc)
      expect((await getDoc(doc(c.firestore(), statement))).data()).toEqual(statementDoc)
      expect((await getDoc(doc(c.firestore(), path))).data()?.status).toBe('DRAFT')
    })
  })
})

describe('draft deletion', () => {
  it('leaves monthly budget and card statement documents untouched', async () => {
    await seed()
    const db = env.authenticatedContext('A').firestore()
    await assertSucceeds(deleteDoc(doc(db, path)))
    await env.withSecurityRulesDisabled(async (c) => {
      expect((await getDoc(doc(c.firestore(), path))).exists()).toBe(false)
      expect((await getDoc(doc(c.firestore(), budget))).data()).toEqual(budgetDoc)
      expect((await getDoc(doc(c.firestore(), statement))).data()).toEqual(statementDoc)
    })
  })

  it('denies the owner deleting an APPROVED expense', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'users/A/expenses/ap1'), { ...draft, status: 'APPROVED', paymentMethod: 'CASH' })
    })
    await assertFails(deleteDoc(doc(env.authenticatedContext('A').firestore(), 'users/A/expenses/ap1')))
  })
})
