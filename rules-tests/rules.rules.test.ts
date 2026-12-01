import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore'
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

describe('Firestore owner-only rules', () => {
  it('allows the owner to read and write own data (incl. nested subcollections)', async () => {
    const db = env.authenticatedContext('userA').firestore()
    await assertSucceeds(setDoc(doc(db, 'users/userA/categories/c1'), { name: 'Food' }))
    await assertSucceeds(getDoc(doc(db, 'users/userA/categories/c1')))
    await assertSucceeds(setDoc(doc(db, 'users/userA/monthlyBudgets/2026-01/categories/c1'), { a: 1 }))
  })

  it('denies another user (read and write)', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/userB/categories/c1'), { name: 'Secret' })
    })
    const db = env.authenticatedContext('userA').firestore()
    await assertFails(getDoc(doc(db, 'users/userB/categories/c1')))
    await assertFails(setDoc(doc(db, 'users/userB/categories/c2'), { name: 'x' }))
  })

  it('denies unauthenticated access', async () => {
    const db = env.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(db, 'users/userA/categories/c1')))
    await assertFails(setDoc(doc(db, 'users/userA/categories/c1'), { name: 'x' }))
  })

  it('denies paths outside users/{userId}', async () => {
    const db = env.authenticatedContext('userA').firestore()
    await assertFails(setDoc(doc(db, 'public/x'), { a: 1 }))
    await assertFails(getDoc(doc(db, 'public/x')))
  })
})

describe('Categories collection rules', () => {
  it('lets the owner create, rename and deactivate', async () => {
    const db = env.authenticatedContext('userA').firestore()
    const ref = doc(db, 'users/userA/categories/cat1')
    await assertSucceeds(setDoc(ref, { name: 'Food', icon: 'mdi-food', color: '#F44336', active: true }))
    await assertSucceeds(updateDoc(ref, { name: 'Dining' }))
    await assertSucceeds(updateDoc(ref, { active: false }))
  })

  it('denies another user and unauthenticated clients on categories', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/userA/categories/cat2'), { name: 'Rent', active: true })
    })
    const other = env.authenticatedContext('userB').firestore()
    const anon = env.unauthenticatedContext().firestore()
    for (const db of [other, anon]) {
      await assertFails(getDocs(collection(db, 'users/userA/categories')))
      await assertFails(updateDoc(doc(db, 'users/userA/categories/cat2'), { active: false }))
      await assertFails(setDoc(doc(db, 'users/userA/categories/cat3'), { name: 'x' }))
    }
  })
})

describe('Storage owner-only rules', () => {
  it('allows the owner to write and read own receipts', async () => {
    const st = env.authenticatedContext('userA').storage()
    const r = ref(st, 'users/userA/receipts/r1')
    await assertSucceeds(uploadString(r, 'img'))
    await assertSucceeds(getBytes(r))
  })

  it('denies another user', async () => {
    const st = env.authenticatedContext('userA').storage()
    await assertFails(uploadString(ref(st, 'users/userB/receipts/r1'), 'img'))
    await assertFails(getBytes(ref(st, 'users/userB/receipts/r1')))
  })

  it('denies unauthenticated access', async () => {
    const st = env.unauthenticatedContext().storage()
    await assertFails(uploadString(ref(st, 'users/userA/receipts/r1'), 'img'))
    await assertFails(getBytes(ref(st, 'users/userA/receipts/r1')))
  })

  it('denies unknown paths', async () => {
    const st = env.authenticatedContext('userA').storage()
    await assertFails(uploadString(ref(st, 'public/x'), 'img'))
  })
})
