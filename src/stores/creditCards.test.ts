import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useCreditCardsStore, setCreditCardService } from './creditCards'
import { useAuthStore } from './auth'
import type { CreditCardItem, CreditCardService } from '@/services/creditCardService'

const card = (id: string, name: string, active = true): CreditCardItem =>
  ({ id, name, bank: 'BBVA', last4: '4242', closingDay: 15, dueDay: 5, creditLimit: 5000000, active, createdAt: null })
const raw = { name: '  Visa Gold ', bank: ' BBVA ', last4: '4242', closingDay: '15', dueDay: '5', creditLimit: '1234.56' }

function fakeService() {
  let onData: (i: CreditCardItem[]) => void = () => {}
  let onError: (e: unknown) => void = () => {}
  const unsub = vi.fn()
  const svc = {
    subscribe: vi.fn((_u: string, d: typeof onData, e: typeof onError) => { onData = d; onError = e; return unsub }),
    create: vi.fn(async () => 'new'),
    update: vi.fn(async () => {}),
    archive: vi.fn(async () => {}),
  } satisfies CreditCardService
  return { svc, unsub, emit: (i: CreditCardItem[]) => onData(i), fail: (e: unknown) => onError(e) }
}

describe('creditCards store', () => {
  let f: ReturnType<typeof fakeService>
  beforeEach(() => {
    setActivePinia(createPinia())
    f = fakeService()
    setCreditCardService(f.svc)
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })

  it('creates with validated, trimmed input in cents', async () => {
    const s = useCreditCardsStore()
    expect(await s.create(raw)).toBe(true)
    expect(f.svc.create).toHaveBeenCalledWith('u1', { name: 'Visa Gold', bank: 'BBVA', last4: '4242', closingDay: 15, dueDay: 5, creditLimit: 123456 })
  })

  it('rejects invalid input without writing and exposes field errors', async () => {
    const s = useCreditCardsStore()
    expect(await s.create({ ...raw, last4: '42a' })).toBe(false)
    expect(s.fieldErrors.last4).toBeTruthy()
    expect(f.svc.create).not.toHaveBeenCalled()
    expect(await s.update('1', { ...raw, dueDay: '32' })).toBe(false)
    expect(f.svc.update).not.toHaveBeenCalled()
  })

  it('validate() reports validity and sets field errors', () => {
    const s = useCreditCardsStore()
    expect(s.validate({ ...raw, closingDay: '0' })).toBe(false)
    expect(s.fieldErrors.closingDay).toBeTruthy()
    expect(s.validate(raw)).toBe(true)
    expect(s.fieldErrors).toEqual({})
  })

  it('updates via the service with validated input', async () => {
    const s = useCreditCardsStore()
    expect(await s.update('1', { ...raw, name: 'Renamed' })).toBe(true)
    expect(f.svc.update).toHaveBeenCalledWith('u1', '1', expect.objectContaining({ name: 'Renamed', creditLimit: 123456 }))
  })

  it('archives instead of deleting', async () => {
    const s = useCreditCardsStore()
    await s.archive('1')
    expect(f.svc.archive).toHaveBeenCalledWith('u1', '1')
  })

  it('sets a generic error when the service fails', async () => {
    f.svc.archive.mockRejectedValueOnce(new Error('x'))
    const s = useCreditCardsStore()
    expect(await s.archive('1')).toBe(false)
    expect(s.error).toBeTruthy()
  })

  it('active excludes archived and is name-sorted; resolve covers archived and unknown', () => {
    const s = useCreditCardsStore()
    s.start()
    f.emit([card('2', 'visa'), card('1', 'Amex'), card('3', 'Old', false)])
    expect(s.active.map((c) => c.name)).toEqual(['Amex', 'visa'])
    expect(s.resolve('3')).toMatchObject({ name: 'Old', active: false })
    expect(s.resolve('zzz')).toMatchObject({ name: 'Unknown card' })
  })

  it('opens a single listener and reflects live updates', () => {
    const s = useCreditCardsStore()
    s.start(); s.start()
    expect(f.svc.subscribe).toHaveBeenCalledTimes(1)
    f.emit([card('1', 'A')])
    f.emit([card('1', 'A'), card('2', 'B')])
    expect(s.items).toHaveLength(2)
    expect(s.loading).toBe(false)
  })

  it('stops and clears when the user signs out', async () => {
    const s = useCreditCardsStore()
    s.init()
    await nextTick()
    f.emit([card('1', 'A')])
    useAuthStore().user = null
    await nextTick()
    expect(f.unsub).toHaveBeenCalled()
    expect(s.items).toEqual([])
  })

  it('listener error sets error and clears stale data', () => {
    const s = useCreditCardsStore()
    s.start()
    f.emit([card('1', 'A')])
    f.fail(new Error('boom'))
    expect(s.error).toBeTruthy()
    expect(s.items).toEqual([])
  })
})
