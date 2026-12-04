import { ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { validateReceiptFile } from '@/domain/receipt'
import { ReceiptError, type ExtractionResult, type ReceiptService } from '@/services/receiptService'

let service: ReceiptService | null = null
export const setReceiptService = (s: ReceiptService) => { service = s }
const svc = (): ReceiptService => {
  if (!service) throw new Error('ReceiptService not configured')
  return service
}

export type ReceiptStatus = 'idle' | 'uploading' | 'extracting' | 'success' | 'error'

const UNREADABLE_MSG = "We couldn't read this receipt. Try a clearer photo."
const GENERIC_MSG = 'Something went wrong. Please try again.'

export const useReceiptsStore = defineStore('receipts', () => {
  const auth = useAuthStore()
  const status = ref<ReceiptStatus>('idle')
  const error = ref<string | null>(null)
  const fileError = ref<string | null>(null)
  const result = ref<ExtractionResult | null>(null)
  const lastReceiptId = ref<string | null>(null)
  let lastMime = ''

  async function extract() {
    status.value = 'extracting'
    error.value = null
    try {
      result.value = await svc().extract(lastReceiptId.value!, lastMime)
      status.value = 'success'
    } catch (e) {
      if (import.meta.env.DEV) console.error('[receipts]', e)
      error.value = e instanceof ReceiptError && e.reason === 'UNREADABLE' ? UNREADABLE_MSG : GENERIC_MSG
      status.value = 'error'
    }
  }

  async function submit(file: File) {
    fileError.value = validateReceiptFile(file)
    if (fileError.value) return
    if (!auth.uid) return
    result.value = null
    error.value = null
    lastReceiptId.value = crypto.randomUUID()
    lastMime = file.type
    status.value = 'uploading'
    try {
      await svc().upload(auth.uid, lastReceiptId.value, file)
    } catch (e) {
      if (import.meta.env.DEV) console.error('[receipts]', e)
      error.value = GENERIC_MSG
      lastReceiptId.value = null
      status.value = 'error'
      return
    }
    await extract()
  }

  async function retry() {
    if (lastReceiptId.value) await extract()
  }

  function reset() {
    status.value = 'idle'
    error.value = null
    fileError.value = null
    result.value = null
    lastReceiptId.value = null
  }

  return { status, error, fileError, result, lastReceiptId, submit, retry, reset }
})
