import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createAppRouter } from '@/router'
import { useAuthStore } from '@/stores/auth'
import { setExpenseDraftService } from '@/stores/drafts'
import AppShell from './AppShell.vue'

const createManual = vi.fn(async (_u: string, _d: unknown) => 'm1')
const fakeDrafts = () => ({
  subscribeDrafts: vi.fn(() => () => {}), subscribeDraft: vi.fn(() => () => {}), save: vi.fn(async () => {}),
  createManual, delete: vi.fn(async () => {}), getImageUrl: vi.fn(async () => ''),
})

async function mountShell(width: number, path = '/dashboard') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.user = { uid: 'u1', email: 'me@example.com', displayName: null }
  auth.markReady()
  const router = createAppRouter(createMemoryHistory())
  await router.push(path)
  await router.isReady()
  const vuetify = createVuetify({ components, directives, display: { mobileBreakpoint: 'md' } })
  const wrapper = mount(
    { template: '<v-app><AppShell /></v-app>', components: { AppShell } },
    { global: { plugins: [pinia, router, vuetify] }, attachTo: document.body },
  )
  window.innerWidth = width
  window.dispatchEvent(new Event('resize'))
  await flushPromises()
  return { wrapper, router, auth }
}

describe('AppShell', () => {
  beforeEach(() => { document.body.innerHTML = ''; createManual.mockClear(); setExpenseDraftService(fakeDrafts()) })

  it('shows a Manual expense button on desktop that creates a draft and opens it', async () => {
    const { wrapper, router } = await mountShell(1280)
    await wrapper.find('[data-testid="manual-expense"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/drafts/m1'))
    expect(createManual).toHaveBeenCalledTimes(1)
  })

  it('shows a secondary Manual expense action on mobile that creates a draft and opens it', async () => {
    const { wrapper, router } = await mountShell(400)
    expect(wrapper.find('[data-testid="scan-fab"]').exists()).toBe(true)
    await wrapper.find('[data-testid="manual-expense"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/drafts/m1'))
  })

  it('shows an error and stays put when creation fails', async () => {
    createManual.mockRejectedValueOnce(new Error('x'))
    const { wrapper, router } = await mountShell(1280)
    await wrapper.find('[data-testid="manual-expense"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(document.body.textContent).toMatch(/could not create/i)
  })


  it('shows bottom navigation with FAB and no drawer on mobile', async () => {
    const { wrapper } = await mountShell(400)
    expect(wrapper.find('[data-testid="bottom-nav"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="nav-drawer"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="scan-fab"]').exists()).toBe(true)
    for (const label of ['Dashboard', 'Expenses', 'Cards', 'Budgets']) {
      expect(wrapper.find('[data-testid="bottom-nav"]').text()).toContain(label)
    }
  })

  it('shows drawer with the five destinations and no bottom nav on desktop', async () => {
    const { wrapper } = await mountShell(1280)
    expect(wrapper.find('[data-testid="nav-drawer"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="bottom-nav"]').exists()).toBe(false)
    const text = wrapper.find('[data-testid="nav-drawer"]').text()
    for (const label of ['Dashboard', 'Scan Ticket', 'Expenses', 'Cards', 'Budgets']) expect(text).toContain(label)
  })

  it('keeps exactly five primary destinations', async () => {
    const { wrapper } = await mountShell(1280, '/categories')
    const ids = wrapper.findAll('[data-testid^="nav-"]:not([data-testid="nav-drawer"])').map((e) => e.attributes('data-testid'))
    expect([...new Set(ids)].sort()).toEqual(['nav-budgets', 'nav-cards', 'nav-dashboard', 'nav-expenses', 'nav-scan'])
  })

  it('opens categories from the Budgets view', async () => {
    const { wrapper, router } = await mountShell(1280, '/budgets')
    await wrapper.find('[data-testid="manage-categories"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/categories'))
  })

  it('keeps five primary destinations on /templates and opens it from Budgets', async () => {
    const { wrapper, router } = await mountShell(1280, '/budgets')
    await wrapper.find('[data-testid="manage-templates"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/templates'))
    await flushPromises()
    const ids = wrapper.findAll('[data-testid^="nav-"]:not([data-testid="nav-drawer"])').map((e) => e.attributes('data-testid'))
    expect([...new Set(ids)].sort()).toEqual(['nav-budgets', 'nav-cards', 'nav-dashboard', 'nav-expenses', 'nav-scan'])
  })

  it('opens Expenses from the bottom nav and marks it active', async () => {
    const { wrapper, router } = await mountShell(400)
    await wrapper.find('[data-testid="nav-expenses"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/expenses'))
    await flushPromises()
    expect(wrapper.find('[data-testid="nav-expenses"]').classes()).toContain('v-btn--active')
  })

  it('navigates from bottom nav and marks the destination active', async () => {
    const { wrapper, router } = await mountShell(400)
    await wrapper.find('[data-testid="nav-cards"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/cards'))
    await flushPromises()
    expect(wrapper.find('[data-testid="nav-cards"]').classes()).toContain('v-btn--active')
  })

  it('keeps Budgets active in the bottom nav on a budget detail route', async () => {
    const { wrapper } = await mountShell(400, '/budgets/2026-12')
    expect(wrapper.find('[data-testid="nav-budgets"]').classes()).toContain('v-btn--active')
  })

  it('keeps Budgets active in the drawer on a budget detail route', async () => {
    const { wrapper } = await mountShell(1280, '/budgets/2026-12')
    expect(wrapper.find('[data-testid="nav-budgets"]').classes()).toContain('v-list-item--active')
  })

  it('Scan Ticket control routes to scan', async () => {
    const { wrapper, router } = await mountShell(400)
    await wrapper.find('[data-testid="scan-fab"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/scan'))
  })

  it('keeps the current route when the viewport is resized', async () => {
    const { wrapper, router } = await mountShell(1280, '/budgets')
    window.innerWidth = 400
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(wrapper.find('[data-testid="bottom-nav"]').exists()).toBe(true)
    expect(router.currentRoute.value.path).toBe('/budgets')
  })

  it('renders the routed view', async () => {
    const { wrapper } = await mountShell(1280, '/dashboard')
    await flushPromises()
    expect(wrapper.text()).toContain('Dashboard')
  })

  it('shows identity and Sign out in the user menu; sign-out returns to login', async () => {
    const { wrapper, router, auth } = await mountShell(1280)
    vi.spyOn(auth, 'signOut').mockImplementation(async () => { auth.user = null; return true })
    await wrapper.find('[data-testid="user-menu"]').trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('me@example.com')
    const btn = document.body.querySelector('[data-testid="sign-out"]') as HTMLElement
    expect(btn).toBeTruthy()
    btn.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/login'))
  })
})
