import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from 'firebase/auth'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import { connectStorageEmulator, getStorage, ref, uploadString } from 'firebase/storage'
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'

const PROJECT = 'demo-exp-con'
let env: RulesTestEnvironment
let app: FirebaseApp
let uid: string

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  })
  app = initializeApp({ apiKey: 'demo', projectId: PROJECT, storageBucket: `${PROJECT}.appspot.com` }, 'extract-test')
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFunctionsEmulator(getFunctions(app), '127.0.0.1', 5001)
  connectStorageEmulator(getStorage(app), '127.0.0.1', 9199)
  uid = (await createUserWithEmailAndPassword(auth, `u${Date.now()}@test.dev`, 'password123')).user.uid
})
afterAll(async () => { await env.cleanup(); await deleteApp(app) })
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    await setDoc(doc(db, `users/${uid}/categories/groc`), { name: 'Groceries', active: true })
    await setDoc(doc(db, `users/${uid}/monthlyBudgets/2026-11`), { totalSpent: 0 })
    await setDoc(doc(db, `users/${uid}/monthlyBudgets/2026-11/categories/groc`), { spentAmount: 0 })
    await setDoc(doc(db, `users/${uid}/creditCards/c1/monthlyStatements/2026-11`), { currentRevolvingCharges: 0 })
  })
})

const upload = (id: string, body: string) =>
  uploadString(ref(getStorage(app), `users/${uid}/receipts/${id}`), body, 'raw', { contentType: 'image/png' })
const extract = (id: string) => httpsCallable<unknown, { expenseId: string; totalAmount: number }>(getFunctions(app), 'extractReceipt')({ receiptId: id, mimeType: 'image/png' })
const read = async (path: string) => {
  let data: Record<string, unknown> | undefined
  await env.withSecurityRulesDisabled(async (c) => { data = (await getDoc(doc(c.firestore(), path))).data() })
  return data
}

describe('extractReceipt callable (emulators, fake extractor)', () => {
  it('writes a DRAFT with source AI and leaves budgets and statements untouched', async () => {
    await upload('r1', 'receipt-bytes')
    const res = await extract('r1')
    expect(res.data.totalAmount).toBe(1999)
    const d = await read(`users/${uid}/expenses/r1`)
    expect(d).toMatchObject({ status: 'DRAFT', source: 'AI', monthKey: '2026-11', totalAmount: 1999, paymentMethod: null })
    expect((d!.items as { categoryId: string }[]).every((i) => i.categoryId === 'groc')).toBe(true)
    expect(await read(`users/${uid}/monthlyBudgets/2026-11`)).toEqual({ totalSpent: 0 })
    expect(await read(`users/${uid}/monthlyBudgets/2026-11/categories/groc`)).toEqual({ spentAmount: 0 })
    expect(await read(`users/${uid}/creditCards/c1/monthlyStatements/2026-11`)).toEqual({ currentRevolvingCharges: 0 })
  })

  it('retry replaces the items of the same draft', async () => {
    await upload('r2', 'receipt-bytes')
    await extract('r2')
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), `users/${uid}/expenses/r2`), { items: [{ itemId: 'x' }], totalAmount: 1, merchant: 'Stale' }, { merge: true })
    })
    await extract('r2')
    const d = await read(`users/${uid}/expenses/r2`)
    expect(d!.items).toHaveLength(2)
    expect(d!.merchant).toBe('Fake Market')
    expect(d!.totalAmount).toBe(1999)
  })

  it('writes nothing for an unreadable receipt', async () => {
    await upload('r3', 'UNREADABLE blurry')
    await expect(extract('r3')).rejects.toMatchObject({ code: 'functions/failed-precondition', details: { reason: 'UNREADABLE' } })
    expect(await read(`users/${uid}/expenses/r3`)).toBeUndefined()
  })

  it('returns not-found when the receipt file does not exist', async () => {
    await expect(extract('missing')).rejects.toMatchObject({ code: 'functions/not-found' })
    let empty = false
    await env.withSecurityRulesDisabled(async (c) => { empty = (await getDocs(collection(c.firestore(), `users/${uid}/expenses`))).empty })
    expect(empty).toBe(true)
  })
})
