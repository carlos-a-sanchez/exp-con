import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { setBudgetTemplateService, useBudgetTemplatesStore } from './budgetTemplates'
import { useAuthStore } from './auth'
import type { BudgetTemplateItem, BudgetTemplateService } from '@/services/budgetTemplateService'

const tpl = (id: string, name: string): BudgetTemplateItem =>
  ({ id, name, categories: [{ categoryId: 'c1', defaultAmount: 100 }] })
const rows = [{ categoryId: 'c1', defaultAmount: 125050 }]

function fakeService() {
  let onData: (i: BudgetTemplateItem[]) => void = () => {}
  let onError: (e: unknown) => void = () => {}
  const unsub = vi.fn()
  const svc = {
    subscribe: vi.fn((_u: string, d: typeof onData, e: typeof onError) => { onData = d; onError = e; return unsub }),
    create: vi.fn(async () => 'new'),
    update: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  } satisfies BudgetTemplateService
  return { svc, unsub, emit: (i: BudgetTemplateItem[]) => onData(i), fail: (e: unknown) => onError(e) }
}

describe('budget templates store', () => {
  let f: ReturnType<typeof fakeService>
  beforeEach(() => {
    setActivePinia(createPinia())
    f = fakeService()
    setBudgetTemplateService(f.svc)
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })

  it('creates with a trimmed name and cent amounts', async () => {
    const s = useBudgetTemplatesStore()
    expect(await s.create({ name: '  Standard ', categories: rows })).toBe(true)
    expect(f.svc.create).toHaveBeenCalledWith('u1', { name: 'Standard', categories: rows })
  })

  it('rejects invalid names, empty rows and bad amounts without writing', async () => {
    const s = useBudgetTemplatesStore()
    s.start()
    f.emit([tpl('1', 'Standard')])
    expect(await s.create({ name: 'standard', categories: rows })).toBe(false)
    expect(s.error).toMatch(/already exists/i)
    expect(await s.create({ name: 'New', categories: [] })).toBe(false)
    expect(await s.create({ name: 'New', categories: [{ categoryId: 'c1', defaultAmount: 1.5 }] })).toBe(false)
    expect(f.svc.create).not.toHaveBeenCalled()
  })

  it('updates, ignoring itself in uniqueness', async () => {
    const s = useBudgetTemplatesStore()
    s.start()
    f.emit([tpl('1', 'Standard')])
    expect(await s.update('1', { name: 'STANDARD', categories: [{ categoryId: 'c1', defaultAmount: 1600000 }] })).toBe(true)
    expect(f.svc.update).toHaveBeenCalledWith('u1', '1', { name: 'STANDARD', categories: [{ categoryId: 'c1', defaultAmount: 1600000 }] })
  })

  it('removes via the service', async () => {
    const s = useBudgetTemplatesStore()
    await s.remove('1')
    expect(f.svc.remove).toHaveBeenCalledWith('u1', '1')
  })

  it('sorted is name-ordered', () => {
    const s = useBudgetTemplatesStore()
    s.start()
    f.emit([tpl('2', 'Zed'), tpl('1', 'Alpha')])
    expect(s.sorted.map((t) => t.name)).toEqual(['Alpha', 'Zed'])
  })

  it('opens a single listener and reflects live updates', () => {
    const s = useBudgetTemplatesStore()
    s.start(); s.start()
    expect(f.svc.subscribe).toHaveBeenCalledTimes(1)
    f.emit([tpl('1', 'A')])
    f.emit([tpl('1', 'A'), tpl('2', 'B')])
    expect(s.items).toHaveLength(2)
    expect(s.loading).toBe(false)
  })

  it('stops and clears on sign-out, starts on sign-in', async () => {
    const s = useBudgetTemplatesStore()
    s.init()
    await nextTick()
    f.emit([tpl('1', 'A')])
    useAuthStore().user = null
    await nextTick()
    expect(f.unsub).toHaveBeenCalled()
    expect(s.items).toEqual([])
    useAuthStore().user = { uid: 'u2', email: null, displayName: null }
    await nextTick()
    expect(f.svc.subscribe).toHaveBeenLastCalledWith('u2', expect.any(Function), expect.any(Function))
  })

  it('listener error clears stale data and sets error', () => {
    const s = useBudgetTemplatesStore()
    s.start()
    f.emit([tpl('1', 'A')])
    f.fail(new Error('boom'))
    expect(s.error).toBeTruthy()
    expect(s.items).toEqual([])
  })

  it('write failure sets error', async () => {
    const s = useBudgetTemplatesStore()
    f.svc.create.mockRejectedValueOnce(new Error('x'))
    expect(await s.create({ name: 'A', categories: rows })).toBe(false)
    expect(s.error).toBeTruthy()
  })
})
