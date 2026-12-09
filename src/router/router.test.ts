import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter } from './index'
import { useAuthStore } from '@/stores/auth'

function setup(signedIn: boolean | 'pending') {
  setActivePinia(createPinia())
  const auth = useAuthStore()
  const router = createAppRouter(createMemoryHistory())
  if (signedIn !== 'pending') {
    auth.user = signedIn ? { uid: 'u1', email: 'a@b.com', displayName: null } : null
    auth.ready = true
    auth.markReady()
  }
  return { auth, router }
}

describe('route guard', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it.each(['/dashboard', '/cards', '/budgets', '/budgets/2026-12', '/scan', '/categories', '/templates', '/drafts', '/drafts/x', '/expenses', '/expenses/x', '/cards/k1/charges', '/cards/k1/installments', '/nope/unknown'])(
    'redirects signed-out user from %s to /login',
    async (path) => {
      const { router } = setup(false)
      await router.push(path)
      expect(router.currentRoute.value.path).toBe('/login')
      expect(router.currentRoute.value.query.redirect).toBe(path)
    },
  )

  it('lets signed-in user reach protected routes', async () => {
    const { router } = setup(true)
    await router.push('/budgets')
    expect(router.currentRoute.value.path).toBe('/budgets')
  })

  it('lets signed-in user reach a budget detail', async () => {
    const { router } = setup(true)
    await router.push('/budgets/2026-12')
    expect(router.currentRoute.value.name).toBe('budget-detail')
    expect(router.currentRoute.value.params.month).toBe('2026-12')
  })

  it('lets signed-in user reach /categories', async () => {
    const { router } = setup(true)
    await router.push('/categories')
    expect(router.currentRoute.value.name).toBe('categories')
  })

  it('lets signed-in user reach /templates', async () => {
    const { router } = setup(true)
    await router.push('/templates')
    expect(router.currentRoute.value.name).toBe('templates')
  })

  it('lets signed-in user reach /drafts and a draft review', async () => {
    const { router } = setup(true)
    await router.push('/drafts')
    expect(router.currentRoute.value.name).toBe('drafts')
    await router.push('/drafts/abc')
    expect(router.currentRoute.value.name).toBe('draft-review')
    expect(router.currentRoute.value.params.expenseId).toBe('abc')
  })

  it('sends signed-in user from /login to dashboard', async () => {
    const { router } = setup(true)
    await router.push('/login')
    expect(router.currentRoute.value.path).toBe('/dashboard')
  })

  it('opens dashboard at /', async () => {
    const { router } = setup(true)
    await router.push('/')
    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  it('waits for auth state before deciding', async () => {
    const { auth, router } = setup('pending')
    let settled = false
    const nav = router.push('/budgets').then(() => { settled = true })
    await new Promise((r) => setTimeout(r, 20))
    expect(settled).toBe(false)
    auth.user = { uid: 'u1', email: null, displayName: null }
    auth.ready = true
    auth.markReady()
    await nav
    expect(router.currentRoute.value.path).toBe('/budgets')
  })
})
