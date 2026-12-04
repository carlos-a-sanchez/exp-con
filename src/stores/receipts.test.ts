import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useReceiptsStore, setReceiptService } from './receipts'
import { useAuthStore } from './auth'
import { ReceiptError, type ReceiptService } from '@/services/receiptService'

const file = (type = 'image/png', size = 100) => ({ type, size }) as File
const result = { expenseId: 'r1', merchant: 'Walmart', totalAmount: 1999 }
let svc: { upload: ReturnType<typeof vi.fn>; extract: ReturnType<typeof vi.fn> }

beforeEach(() => {
  setActivePinia(createPinia())
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  svc = { upload: vi.fn(async () => {}), extract: vi.fn(async () => result) }
  setReceiptService(svc as unknown as ReceiptService)
})

describe('receipts store', () => {
  it('uploads then extracts and ends in success', async () => {
    const s = useReceiptsStore()
    await s.submit(file())
    expect(svc.upload).toHaveBeenCalledWith('u1', expect.any(String), expect.anything())
    const id = svc.upload.mock.calls[0][1]
    expect(svc.extract).toHaveBeenCalledWith(id, 'image/png')
    expect(s.status).toBe('success')
    expect(s.result).toEqual(result)
  })

  it('goes through uploading then extracting', async () => {
    const s = useReceiptsStore()
    let release!: () => void
    svc.upload.mockImplementation(() => new Promise<void>((r) => { release = r }))
    let finish!: (v: typeof result) => void
    svc.extract.mockImplementation(() => new Promise((r) => { finish = r }))
    const p = s.submit(file())
    expect(s.status).toBe('uploading')
    release()
    await vi.waitFor(() => expect(s.status).toBe('extracting'))
    finish(result)
    await p
    expect(s.status).toBe('success')
  })

  it('rejects invalid files without calling the service', async () => {
    const s = useReceiptsStore()
    await s.submit(file('text/plain'))
    expect(s.fileError).toBeTruthy()
    expect(s.status).toBe('idle')
    expect(svc.upload).not.toHaveBeenCalled()
  })

  it('maps UNREADABLE to the friendly message', async () => {
    svc.extract.mockRejectedValue(new ReceiptError('UNREADABLE'))
    const s = useReceiptsStore()
    await s.submit(file())
    expect(s.status).toBe('error')
    expect(s.error).toMatch(/couldn't read/i)
  })

  it('maps other errors to the generic message', async () => {
    svc.extract.mockRejectedValue(new Error('boom'))
    const s = useReceiptsStore()
    await s.submit(file())
    expect(s.status).toBe('error')
    expect(s.error).toMatch(/try again/i)
    expect(s.error).not.toMatch(/couldn't read/i)
  })

  it('maps upload failures to an error', async () => {
    svc.upload.mockRejectedValue(new Error('net'))
    const s = useReceiptsStore()
    await s.submit(file())
    expect(s.status).toBe('error')
    expect(svc.extract).not.toHaveBeenCalled()
  })

  it('retry re-extracts the same receipt without re-uploading', async () => {
    svc.extract.mockRejectedValueOnce(new ReceiptError('UNREADABLE'))
    const s = useReceiptsStore()
    await s.submit(file('application/pdf'))
    const id = svc.upload.mock.calls[0][1]
    await s.retry()
    expect(svc.upload).toHaveBeenCalledTimes(1)
    expect(svc.extract).toHaveBeenLastCalledWith(id, 'application/pdf')
    expect(s.status).toBe('success')
    expect(s.error).toBeNull()
  })

  it('retry after success replaces the result', async () => {
    const s = useReceiptsStore()
    await s.submit(file())
    svc.extract.mockResolvedValue({ ...result, totalAmount: 5000 })
    await s.retry()
    expect(s.result?.totalAmount).toBe(5000)
  })

  it('failed retry keeps the receipt for another attempt', async () => {
    const s = useReceiptsStore()
    await s.submit(file())
    svc.extract.mockRejectedValue(new ReceiptError('UNREADABLE'))
    await s.retry()
    expect(s.status).toBe('error')
    svc.extract.mockResolvedValue(result)
    await s.retry()
    expect(s.status).toBe('success')
  })

  it('reset returns to idle', async () => {
    const s = useReceiptsStore()
    await s.submit(file())
    s.reset()
    expect(s.status).toBe('idle')
    expect(s.result).toBeNull()
  })
})
