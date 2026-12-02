import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore'
import { createFirebaseBudgetTemplateService } from '../src/services/firebaseBudgetTemplateService'
import type { BudgetTemplateItem } from '../src/services/budgetTemplateService'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con-templates',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })

describe('budgetTemplates access', () => {
  const tpl = { name: 'Standard', categories: [{ categoryId: 'c1', defaultAmount: 100 }] }

  it('allows the owner', async () => {
    const db = env.authenticatedContext('A').firestore()
    await assertSucceeds(setDoc(doc(db, 'users/A/budgetTemplates/t1'), tpl))
    await assertSucceeds(getDoc(doc(db, 'users/A/budgetTemplates/t1')))
  })

  it('denies another user', async () => {
    const db = env.authenticatedContext('B').firestore()
    await assertFails(getDoc(doc(db, 'users/A/budgetTemplates/t1')))
    await assertFails(setDoc(doc(db, 'users/A/budgetTemplates/t1'), tpl))
  })

  it('denies unauthenticated access', async () => {
    const db = env.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(db, 'users/A/budgetTemplates/t1')))
    await assertFails(setDoc(doc(db, 'users/A/budgetTemplates/t1'), tpl))
  })
})

describe('firebaseBudgetTemplateService', () => {
  it('creates, updates, removes and streams; leaves monthly budgets untouched', async () => {
    const db = env.authenticatedContext('u1').firestore() as unknown as Firestore
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/u1/monthlyBudgets/2026-12'), { month: '2026-12', totalAllocated: 500 })
    })
    const svc = createFirebaseBudgetTemplateService(db)
    const snapshots: BudgetTemplateItem[][] = []
    const unsub = svc.subscribe('u1', (i) => snapshots.push(i), (e) => { throw e })

    const id = await svc.create('u1', { name: 'Std', categories: [{ categoryId: 'rent', defaultAmount: 125050 }] })
    expect((await getDoc(doc(db, `users/u1/budgetTemplates/${id}`))).data()).toEqual({
      name: 'Std', categories: [{ categoryId: 'rent', defaultAmount: 125050 }],
    })

    await svc.update('u1', id, { name: 'Std', categories: [{ categoryId: 'food', defaultAmount: 999 }] })
    expect((await getDoc(doc(db, `users/u1/budgetTemplates/${id}`))).data()!.categories).toEqual([{ categoryId: 'food', defaultAmount: 999 }])
    await expect.poll(() => snapshots.at(-1)?.find((t) => t.id === id)?.categories[0]?.categoryId).toBe('food')

    await svc.remove('u1', id)
    expect((await getDoc(doc(db, `users/u1/budgetTemplates/${id}`))).exists()).toBe(false)
    await expect.poll(() => snapshots.at(-1)?.length).toBe(0)

    expect((await getDoc(doc(db, 'users/u1/monthlyBudgets/2026-12'))).data()).toEqual({ month: '2026-12', totalAllocated: 500 })
    unsub()
  })
})
