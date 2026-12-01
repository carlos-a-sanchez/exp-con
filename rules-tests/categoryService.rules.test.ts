import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, type Firestore } from 'firebase/firestore'
import { createFirebaseCategoryService } from '../src/services/firebaseCategoryService'
import type { CategoryItem } from '../src/services/categoryService'

let env: RulesTestEnvironment
let db: Firestore

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-exp-con-categories',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
  db = env.authenticatedContext('u1').firestore() as unknown as Firestore
})
afterAll(async () => { await env.cleanup() })

describe('firebaseCategoryService', () => {
  it('creates, updates, deactivates (never deletes) and streams changes', async () => {
    const svc = createFirebaseCategoryService(db)
    const snapshots: CategoryItem[][] = []
    const unsub = svc.subscribe('u1', (i) => snapshots.push(i), (e) => { throw e })

    const id = await svc.create('u1', { name: 'Food', icon: 'mdi-food', color: '#F44336' })
    const created = (await getDoc(doc(db, `users/u1/categories/${id}`))).data()!
    expect(created).toMatchObject({ name: 'Food', icon: 'mdi-food', color: '#F44336', active: true })
    expect(created.createdAt).toBeTruthy()

    await svc.update('u1', id, { name: 'Dining' })
    await svc.deactivate('u1', id)
    const after = (await getDoc(doc(db, `users/u1/categories/${id}`))).data()!
    expect(after).toMatchObject({ name: 'Dining', active: false })

    await expect.poll(() => snapshots.at(-1)?.find((c) => c.id === id)?.active).toBe(false)
    unsub()
  })
})
