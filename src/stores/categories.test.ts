import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useCategoriesStore, setCategoryService } from './categories'
import { useAuthStore } from './auth'
import type { CategoryItem, CategoryService } from '@/services/categoryService'

const item = (id: string, name: string, active = true): CategoryItem =>
  ({ id, name, icon: 'mdi-tag', color: '#2196F3', active, createdAt: null })

function fakeService() {
  let onData: (i: CategoryItem[]) => void = () => {}
  let onError: (e: unknown) => void = () => {}
  const unsub = vi.fn()
  const svc = {
    subscribe: vi.fn((_u: string, d: typeof onData, e: typeof onError) => { onData = d; onError = e; return unsub }),
    create: vi.fn(async () => 'new'),
    update: vi.fn(async () => {}),
    deactivate: vi.fn(async () => {}),
  } satisfies CategoryService
  return { svc, unsub, emit: (i: CategoryItem[]) => onData(i), fail: (e: unknown) => onError(e) }
}

describe('categories store', () => {
  let f: ReturnType<typeof fakeService>
  beforeEach(() => {
    setActivePinia(createPinia())
    f = fakeService()
    setCategoryService(f.svc)
    useAuthStore().user = { uid: 'u1', email: null, displayName: null }
  })

  it('creates with a trimmed name via the service', async () => {
    const s = useCategoriesStore()
    expect(await s.create({ name: '  Rent ', icon: 'mdi-home', color: '#F44336' })).toBe(true)
    expect(f.svc.create).toHaveBeenCalledWith('u1', { name: 'Rent', icon: 'mdi-home', color: '#F44336' })
  })

  it('rejects invalid names without writing', async () => {
    const s = useCategoriesStore()
    s.start()
    f.emit([item('1', 'Food')])
    expect(await s.create({ name: 'food', icon: 'i', color: 'c' })).toBe(false)
    expect(s.error).toMatch(/already exists/i)
    expect(f.svc.create).not.toHaveBeenCalled()
  })

  it('renames via update, ignoring itself in uniqueness', async () => {
    const s = useCategoriesStore()
    s.start()
    f.emit([item('1', 'Food')])
    expect(await s.update('1', { name: 'Dining' })).toBe(true)
    expect(f.svc.update).toHaveBeenCalledWith('u1', '1', { name: 'Dining' })
    expect(await s.update('1', { name: 'FOOD' })).toBe(true)
  })

  it('deactivates instead of deleting', async () => {
    const s = useCategoriesStore()
    await s.deactivate('1')
    expect(f.svc.deactivate).toHaveBeenCalledWith('u1', '1')
  })

  it('active excludes inactive and is name-sorted; resolve covers inactive and unknown', () => {
    const s = useCategoriesStore()
    s.start()
    f.emit([item('2', 'Rent'), item('1', 'Food'), item('3', 'Old', false)])
    expect(s.active.map((c) => c.name)).toEqual(['Food', 'Rent'])
    expect(s.resolve('3')).toMatchObject({ name: 'Old', active: false })
    expect(s.resolve('zzz')).toMatchObject({ name: 'Unknown category' })
  })

  it('opens a single listener and reflects live updates', () => {
    const s = useCategoriesStore()
    s.start(); s.start()
    expect(f.svc.subscribe).toHaveBeenCalledTimes(1)
    f.emit([item('1', 'Food')])
    expect(s.items).toHaveLength(1)
    f.emit([item('1', 'Food'), item('2', 'Rent')])
    expect(s.items).toHaveLength(2)
    expect(s.loading).toBe(false)
  })

  it('stops and clears when the user signs out', async () => {
    const s = useCategoriesStore()
    s.init()
    await nextTick()
    f.emit([item('1', 'Food')])
    useAuthStore().user = null
    await nextTick()
    expect(f.unsub).toHaveBeenCalled()
    expect(s.items).toEqual([])
  })

  it('starts when a user signs in after init', async () => {
    useAuthStore().user = null
    const s = useCategoriesStore()
    s.init()
    expect(f.svc.subscribe).not.toHaveBeenCalled()
    useAuthStore().user = { uid: 'u2', email: null, displayName: null }
    await nextTick()
    expect(f.svc.subscribe).toHaveBeenCalledWith('u2', expect.any(Function), expect.any(Function))
  })

  it('listener error sets error and clears stale data', () => {
    const s = useCategoriesStore()
    s.start()
    f.emit([item('1', 'Food')])
    f.fail(new Error('boom'))
    expect(s.error).toBeTruthy()
    expect(s.items).toEqual([])
  })
})
