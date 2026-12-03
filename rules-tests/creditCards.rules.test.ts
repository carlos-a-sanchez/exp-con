import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { createFirebaseCreditCardService } from '../src/services/firebaseCreditCardService'
import type { CreditCardItem } from '../src/services/creditCardService'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con-credit-cards',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const card = { name: 'Visa', bank: 'BBVA', last4: '4242', closingDay: 15, dueDay: 5, creditLimit: 5000000, active: true }

describe('creditCards access', () => {
  it('allows the owner to create, update and archive', async () => {
    const db = env.authenticatedContext('A').firestore()
    const ref = doc(db, 'users/A/creditCards/c1')
    await assertSucceeds(setDoc(ref, card))
    await assertSucceeds(updateDoc(ref, { name: 'Renamed' }))
    await assertSucceeds(updateDoc(ref, { active: false }))
    await assertSucceeds(getDoc(ref))
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s', async (_n, ctx) => {
      await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'users/A/creditCards/c1'), card) })
      const db = ctx().firestore()
      await assertFails(getDoc(doc(db, 'users/A/creditCards/c1')))
      await assertFails(setDoc(doc(db, 'users/A/creditCards/c1'), card))
      await assertFails(updateDoc(doc(db, 'users/A/creditCards/c1'), { active: false }))
    })
})

describe('firebaseCreditCardService', () => {
  it('creates with cents and server timestamp, updates, archives (never deletes) and streams changes', async () => {
    const db = env.authenticatedContext('u1').firestore() as unknown as Firestore
    const svc = createFirebaseCreditCardService(db)
    const snapshots: CreditCardItem[][] = []
    const unsub = svc.subscribe('u1', (i) => snapshots.push(i), (e) => { throw e })
    const input = { name: 'Visa', bank: 'BBVA', last4: '4242', closingDay: 15, dueDay: 5, creditLimit: 5000000 }

    const id = await svc.create('u1', input)
    const created = (await getDoc(doc(db, `users/u1/creditCards/${id}`))).data()!
    expect(created).toMatchObject({ ...input, active: true })
    expect(Number.isInteger(created.creditLimit)).toBe(true)
    expect(created.createdAt).toBeTruthy()

    await svc.update('u1', id, { ...input, name: 'Renamed', dueDay: 10 })
    await svc.archive('u1', id)
    const after = (await getDoc(doc(db, `users/u1/creditCards/${id}`))).data()!
    expect(after).toMatchObject({ name: 'Renamed', dueDay: 10, active: false })

    await expect.poll(() => snapshots.at(-1)?.find((c) => c.id === id)?.active).toBe(false)
    unsub()
  })
})
