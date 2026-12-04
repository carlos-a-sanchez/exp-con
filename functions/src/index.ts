import { initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { GoogleGenAI } from '@google/genai'
import { handleExtractReceipt, ReceiptFnError, type ExtractDeps } from './extractReceipt'
import { createGeminiExtractor, GEMINI_LOCATION } from './geminiReceiptExtractor'
import { fakeReceiptExtractor } from './fakeReceiptExtractor'

initializeApp()

const project = process.env.GCLOUD_PROJECT ?? ''
const bucketName = process.env.STORAGE_BUCKET || `${project}.appspot.com`

const extractor = () =>
  process.env.RECEIPT_EXTRACTOR === 'fake' && process.env.FUNCTIONS_EMULATOR === 'true'
    ? fakeReceiptExtractor
    : createGeminiExtractor(new GoogleGenAI({ vertexai: true, project, location: GEMINI_LOCATION }))

function buildDeps(): ExtractDeps {
  const db = getFirestore()
  return {
    now: () => FieldValue.serverTimestamp(),
    extractor: extractor(),
    storage: {
      async read(path) {
        const file = getStorage().bucket(bucketName).file(path)
        if (!(await file.exists())[0]) return null
        return new Uint8Array((await file.download())[0])
      },
    },
    categories: {
      async listActive(uid) {
        const snap = await db.collection(`users/${uid}/categories`).where('active', '==', true).get()
        return snap.docs.map((d) => ({ id: d.id, name: String(d.get('name')) }))
      },
    },
    expenses: {
      upsert: (uid, id, fn) =>
        db.runTransaction(async (tx) => {
          const ref = db.doc(`users/${uid}/expenses/${id}`)
          const snap = await tx.get(ref)
          const w = fn(snap.exists ? (snap.data() as never) : null)
          if (w.mode === 'create') tx.set(ref, w.data)
          else tx.update(ref, w.data)
        }),
    },
  }
}

export const extractReceipt = onCall({ timeoutSeconds: 60 }, async (request) => {
  try {
    return await handleExtractReceipt(buildDeps(), request.auth?.uid ?? null, request.data)
  } catch (e) {
    if (e instanceof ReceiptFnError) throw new HttpsError(e.code, e.message, e.reason ? { reason: e.reason } : undefined)
    console.error('[extractReceipt]', e)
    throw new HttpsError('internal', 'internal')
  }
})
