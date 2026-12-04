import { describe, expect, it, vi } from 'vitest'
import { mapExtractError, createFirebaseReceiptService } from './firebaseReceiptService'
import { ReceiptError } from './receiptService'

describe('mapExtractError', () => {
  it('maps failed-precondition UNREADABLE', () => {
    const e = mapExtractError({ code: 'functions/failed-precondition', details: { reason: 'UNREADABLE' } })
    expect(e).toBeInstanceOf(ReceiptError)
    expect(e.reason).toBe('UNREADABLE')
  })
  it.each([
    [{ code: 'functions/internal' }],
    [{ code: 'functions/failed-precondition', details: { reason: 'NOT_DRAFT' } }],
    [new Error('x')],
  ])('maps everything else to OTHER', (err) => {
    expect(mapExtractError(err).reason).toBe('OTHER')
  })
})

describe('createFirebaseReceiptService.extract', () => {
  it('calls the callable and returns its data, mapping failures', async () => {
    const call = vi.fn(async () => ({ data: { expenseId: 'r1', merchant: 'A', totalAmount: 5 } }))
    const svc = createFirebaseReceiptService({} as never, () => call as never)
    expect(await svc.extract('r1', 'image/png')).toEqual({ expenseId: 'r1', merchant: 'A', totalAmount: 5 })
    expect(call).toHaveBeenCalledWith({ receiptId: 'r1', mimeType: 'image/png' })
    call.mockRejectedValue({ code: 'functions/failed-precondition', details: { reason: 'UNREADABLE' } })
    await expect(svc.extract('r1', 'image/png')).rejects.toMatchObject({ reason: 'UNREADABLE' })
  })
})
