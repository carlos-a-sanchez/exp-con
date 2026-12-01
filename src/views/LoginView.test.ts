import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter } from '@/router'
import { useAuthStore } from '@/stores/auth'
import LoginView from './LoginView.vue'

async function mountLogin(query = '') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.ready = true
  auth.markReady()
  const router = createAppRouter(createMemoryHistory())
  await router.push('/login' + query)
  await router.isReady()
  const wrapper = mount(LoginView, { global: { plugins: [pinia, router] }, attachTo: document.body })
  return { wrapper, auth, router }
}

const setField = async (w: ReturnType<typeof mount>, id: string, v: string) => {
  await w.find(`[data-testid="${id}"] input`).setValue(v)
}

describe('LoginView', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('shows validation errors and does not call sign-in for empty/malformed input', async () => {
    const { wrapper, auth } = await mountLogin()
    const spy = vi.spyOn(auth, 'signInWithEmail')
    await setField(wrapper, 'email', 'not-an-email')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toMatch(/valid email/i)
    expect(wrapper.text()).toMatch(/password is required/i)
    expect(spy).not.toHaveBeenCalled()
  })

  it('signs in and navigates to redirect target', async () => {
    const { wrapper, auth, router } = await mountLogin('?redirect=/budgets')
    vi.spyOn(auth, 'signInWithEmail').mockImplementation(async () => {
      auth.user = { uid: 'u', email: 'a@b.com', displayName: null }
      return true
    })
    await setField(wrapper, 'email', 'a@b.com')
    await setField(wrapper, 'password', 'secret1')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/budgets'))
  })

  it('ignores unsafe redirect targets', async () => {
    const { wrapper, auth, router } = await mountLogin('?redirect=//evil.com')
    vi.spyOn(auth, 'signInWithEmail').mockImplementation(async () => {
      auth.user = { uid: 'u', email: 'a@b.com', displayName: null }
      return true
    })
    await setField(wrapper, 'email', 'a@b.com')
    await setField(wrapper, 'password', 'secret1')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/dashboard'))
  })

  it('shows the store error and stays on login on failure', async () => {
    const { wrapper, auth, router } = await mountLogin()
    vi.spyOn(auth, 'signInWithEmail').mockImplementation(async () => {
      auth.error = 'Invalid email or password.'
      return false
    })
    await setField(wrapper, 'email', 'a@b.com')
    await setField(wrapper, 'password', 'bad')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Invalid email or password.')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('has a Google button that calls the store', async () => {
    const { wrapper, auth } = await mountLogin()
    const spy = vi.spyOn(auth, 'signInWithGoogle').mockResolvedValue(false)
    await wrapper.find('[data-testid="google"]').trigger('click')
    expect(spy).toHaveBeenCalled()
  })

  it('toggles to register mode and calls register', async () => {
    const { wrapper, auth } = await mountLogin()
    const spy = vi.spyOn(auth, 'register').mockResolvedValue(false)
    await wrapper.find('[data-testid="toggle-mode"]').trigger('click')
    await setField(wrapper, 'email', 'new@b.com')
    await setField(wrapper, 'password', 'secret1')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(spy).toHaveBeenCalledWith('new@b.com', 'secret1')
  })

  it('rejects too-short passwords in register mode', async () => {
    const { wrapper, auth } = await mountLogin()
    const spy = vi.spyOn(auth, 'register')
    await wrapper.find('[data-testid="toggle-mode"]').trigger('click')
    await setField(wrapper, 'email', 'new@b.com')
    await setField(wrapper, 'password', '123')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toMatch(/at least 6/i)
    expect(spy).not.toHaveBeenCalled()
  })
})
