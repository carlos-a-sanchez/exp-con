import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'
import { ref, uploadString, getBytes } from 'firebase/storage'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  })
})
afterAll(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const draft = { status: 'DRAFT', source: 'AI', merchant: 'Walmart', totalAmount: 1999, items: [] }
const path = 'users/A/expenses/r1'

describe('receipt files and expenses access', () => {
  it('allows the owner to upload/read a receipt and create/read/update an expense', async () => {
    const ctx = env.authenticatedContext('A')
    const r = ref(ctx.storage(), 'users/A/receipts/r1')
    await assertSucceeds(uploadString(r, 'img'))
    await assertSucceeds(getBytes(r))
    const db = ctx.firestore()
    await assertSucceeds(setDoc(doc(db, path), draft))
    await assertSucceeds(getDoc(doc(db, path)))
    await assertSucceeds(updateDoc(doc(db, path), { merchant: 'Other' }))
  })

  it.each([['another user', () => env.authenticatedContext('B')], ['unauthenticated', () => env.unauthenticatedContext()]])(
    'denies %s', async (_n, ctx) => {
      await env.withSecurityRulesDisabled(async (c) => {
        await setDoc(doc(c.firestore(), path), draft)
        await uploadString(ref(c.storage(), 'users/A/receipts/r1'), 'img')
      })
      const db = ctx().firestore()
      await assertFails(getDoc(doc(db, path)))
      await assertFails(setDoc(doc(db, path), draft))
      await assertFails(updateDoc(doc(db, path), { merchant: 'x' }))
      const st = ctx().storage()
      await assertFails(getBytes(ref(st, 'users/A/receipts/r1')))
      await assertFails(uploadString(ref(st, 'users/A/receipts/r1'), 'x'))
      expect(true).toBe(true)
    })
})
