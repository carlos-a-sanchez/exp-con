import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { errorMessage, NON_ERROR_CODES, type AuthService, type AuthUser } from '@/services/authService'

let service: AuthService | null = null
export const setAuthService = (s: AuthService) => { service = s }
const svc = (): AuthService => {
  if (!service) throw new Error('AuthService not configured')
  return service
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const ready = ref(false)
  const error = ref<string | null>(null)
  let resolveReady!: () => void
  const whenReady = new Promise<void>((r) => { resolveReady = r })

  const uid = computed(() => user.value?.uid ?? null)
  const isAuthenticated = computed(() => !!user.value)

  function markReady() {
    ready.value = true
    resolveReady()
  }

  function init() {
    return svc().onAuthStateChanged((u) => {
      user.value = u
      markReady()
    })
  }

  async function run(action: () => Promise<void>): Promise<boolean> {
    error.value = null
    try {
      await action()
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.error("[auth]", e)
      if (!NON_ERROR_CODES.includes((e as { code?: string })?.code ?? '')) error.value = errorMessage(e)
      return false
    }
  }

  return {
    user, ready, error, whenReady, uid, isAuthenticated, init, markReady,
    signInWithEmail: (email: string, password: string) => run(() => svc().signInWithEmail(email, password)),
    register: (email: string, password: string) => run(() => svc().register(email, password)),
    signInWithGoogle: () => run(() => svc().signInWithGoogle()),
    signOut: () => run(() => svc().signOut()),
  }
})
