import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDocs, setDoc } from 'firebase/firestore'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const item = { itemId: 'a', description: 'Milk', quantity: 1, unitAmount: 1250, amount: 1250, categoryId: 'c1', aiConfidence: 1 }
const base = { source: 'AI', merchant: 'S', date: '2026-12-01', monthKey: '2026-12', totalAmount: 1250, items: [item], receiptImageUrl: null, approvedAt: null }
const seed = () => env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore()
  await setDoc(doc(db, 'users/A/expenses/d'), { ...base, status: 'DRAFT', paymentMethod: null, creditCardId: null })
  await setDoc(doc(db, 'users/A/expenses/p'), { ...base, status: 'APPROVED', paymentMethod: 'CASH', creditCardId: null })
})

describe('expenses list read access', () => {
  it('owner can list the whole collection, DRAFT and APPROVED', async () => {
    await seed()
    const snap = await assertSucceeds(getDocs(collection(env.authenticatedContext('A').firestore(), 'users/A/expenses')))
    expect(snap.docs.map((d) => d.data().status).sort()).toEqual(['APPROVED', 'DRAFT'])
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s listing users/A/expenses', async (_n, ctx) => {
      await seed()
      await assertFails(getDocs(collection(ctx().firestore(), 'users/A/expenses')))
    })
})
