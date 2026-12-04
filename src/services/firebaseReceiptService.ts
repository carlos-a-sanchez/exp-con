import { ref, uploadBytesResumable, type FirebaseStorage } from 'firebase/storage'
import { httpsCallable, type Functions, type HttpsCallable } from 'firebase/functions'
import { userPath } from '@/services/paths'
import { ReceiptError, type ExtractionResult, type ReceiptService } from '@/services/receiptService'

export function mapExtractError(e: unknown): ReceiptError {
  const err = e as { code?: string; details?: { reason?: string } }
  const unreadable = err?.code === 'functions/failed-precondition' && err.details?.reason === 'UNREADABLE'
  return new ReceiptError(unreadable ? 'UNREADABLE' : 'OTHER', (e as Error)?.message)
}

type Extract = HttpsCallable<{ receiptId: string; mimeType: string }, ExtractionResult>

export function createFirebaseReceiptService(
  storage: FirebaseStorage,
  callable: (name: string) => Extract = () => { throw new Error('callable not configured') },
): ReceiptService {
  return {
    async upload(uid, receiptId, file) {
      const task = uploadBytesResumable(ref(storage, userPath(uid, 'receipts', receiptId)), file, { contentType: file.type })
      await new Promise<void>((resolve, reject) => task.on('state_changed', undefined, reject, () => resolve()))
    },
    async extract(receiptId, mimeType) {
      try {
        return (await callable('extractReceipt')({ receiptId, mimeType })).data
      } catch (e) {
        throw mapExtractError(e)
      }
    },
  }
}

export const callableFor = (functions: Functions) => (name: string) =>
  httpsCallable(functions, name) as Extract
