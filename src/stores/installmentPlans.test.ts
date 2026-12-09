import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { useInstallmentPlansStore, setInstallmentPlanService, setInstallmentProcessingService } from './installmentPlans'
import { useAuthStore } from '@/stores/auth'
import type { InstallmentPlanItem, InstallmentPlanService, InstallmentProcessingService } from '@/services/installmentPlanService'

const plan = (o: Partial<InstallmentPlanItem> = {}): InstallmentPlanItem => ({
  id: 'p1', description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
  linkedCategoryId: 'elec', active: true, lastProcessedMonth: null, createdAt: null, ...o,
})
const raw = (o = {}) => ({ description: 'Laptop', totalAmount: '6000.00', totalMonths: '12', linkedCategoryId: 'elec', ...o })

let emit: (items: InstallmentPlanItem[]) => void
let fail: (e: unknown) => void
const unsub = vi.fn()
const svc = {
  subscribe: vi.fn((_u, _c, onData, onError) => { emit = onData; fail = onError; return unsub }),
  create: vi.fn(async () => 'n'),
  update: vi.fn(async () => {}),
  archive: vi.fn(async () => {}),
} satisfies InstallmentPlanService
const proc = { process: vi.fn(async () => {}) } satisfies InstallmentProcessingService

function setup() {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  setInstallmentPlanService(svc)
  setInstallmentProcessingService(proc)
  useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  return useInstallmentPlansStore()
}

describe('installmentPlans store', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })

  it('opens one listener per card and reflects live updates', () => {
    const s = setup()
    s.load('c1'); s.load('c1')
    expect(svc.subscribe).toHaveBeenCalledTimes(1)
    emit([plan(), plan({ id: 'p2', active: false })])
    expect(s.items.map((p) => p.id)).toEqual(['p1'])
  })

  it('stop closes the listener and clears data', () => {
    const s = setup()
    s.load('c1'); emit([plan()]); s.stop()
    expect(unsub).toHaveBeenCalled()
    expect(s.items).toEqual([])
  })

  it('clears data and reports on listener error', () => {
    const s = setup()
    s.load('c1'); emit([plan()]); fail(new Error('x'))
    expect(s.items).toEqual([])
    expect(s.error).toBeTruthy()
  })

  it('creates a 12 x 500.00 plan with computed fields', async () => {
    const s = setup()
    s.load('c1')
    expect(await s.create(raw({ description: '  Laptop ' }))).toBe(true)
    expect(svc.create).toHaveBeenCalledWith('u1', 'c1', {
      description: 'Laptop', totalAmount: 600000, totalMonths: 12, monthlyAmount: 50000, remainingMonths: 12,
      linkedCategoryId: 'elec', active: true, lastProcessedMonth: null,
    })
  })

  it('blocks invalid input and exposes field errors', async () => {
    const s = setup()
    s.load('c1')
    expect(await s.create(raw({ totalMonths: '1', linkedCategoryId: null }))).toBe(false)
    expect(svc.create).not.toHaveBeenCalled()
    expect(s.fieldErrors.totalMonths).toBeTruthy()
    expect(s.fieldErrors.linkedCategoryId).toBeTruthy()
  })

  it('recomputes the schedule when editing an unprocessed plan', async () => {
    const s = setup()
    s.load('c1'); emit([plan()])
    await s.update('p1', raw({ totalAmount: '1000.00', totalMonths: '3' }))
    expect(svc.update).toHaveBeenCalledWith('u1', 'c1', 'p1', expect.objectContaining({
      totalAmount: 100000, totalMonths: 3, monthlyAmount: 33333, remainingMonths: 3,
    }))
  })

  it('only changes description and category after processing', async () => {
    const s = setup()
    s.load('c1'); emit([plan({ lastProcessedMonth: '2026-12', remainingMonths: 11 })])
    await s.update('p1', raw({ description: 'New', totalAmount: '1.00', totalMonths: '2', linkedCategoryId: 'food' }))
    expect(svc.update).toHaveBeenCalledWith('u1', 'c1', 'p1', { description: 'New', linkedCategoryId: 'food' })
  })

  it('archives', async () => {
    const s = setup()
    s.load('c1')
    await s.archive('p1')
    expect(svc.archive).toHaveBeenCalledWith('u1', 'c1', 'p1')
  })

  it('processes the given month', async () => {
    const s = setup()
    expect(await s.process('c1', '2020-01')).toBe(true)
    expect(proc.process).toHaveBeenCalledWith('u1', 'c1', '2020-01')
  })

  it('does not process future months', async () => {
    const s = setup()
    expect(await s.process('c1', '2999-01')).toBe(false)
    expect(proc.process).not.toHaveBeenCalled()
  })

  it('reports processing failure without touching the list', async () => {
    const s = setup()
    s.load('c1'); emit([plan()])
    proc.process.mockRejectedValueOnce(new Error('boom'))
    expect(await s.process('c1', '2020-01')).toBe(false)
    await flushPromises()
    expect(s.processError).toBeTruthy()
    expect(s.items).toHaveLength(1)
  })
})
