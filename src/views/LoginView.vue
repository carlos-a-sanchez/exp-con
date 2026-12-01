<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const mode = ref<'login' | 'register'>('login')
const email = ref('')
const password = ref('')
const submitted = ref(false)
const busy = ref(false)

const emailError = computed(() =>
  !submitted.value ? '' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value) ? '' : 'Enter a valid email address',
)
const passwordError = computed(() => {
  if (!submitted.value) return ''
  if (!password.value) return 'Password is required'
  if (mode.value === 'register' && password.value.length < 6) return 'Password must be at least 6 characters'
  return ''
})

function target() {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : { name: 'dashboard' }
}

async function afterAuth(ok: boolean) {
  if (ok) await router.replace(target())
}

async function submit() {
  submitted.value = true
  if (emailError.value || passwordError.value) return
  busy.value = true
  const fn = mode.value === 'login' ? auth.signInWithEmail : auth.register
  await afterAuth(await fn(email.value, password.value))
  busy.value = false
}

async function google() {
  busy.value = true
  await afterAuth(await auth.signInWithGoogle())
  busy.value = false
}
</script>

<template>
  <v-container class="fill-height" fluid>
    <v-row justify="center" align="center">
      <v-col cols="12" sm="8" md="5" lg="4">
        <v-card class="pa-4">
          <v-card-title>{{ mode === 'login' ? 'Sign in' : 'Create account' }}</v-card-title>
          <v-card-text>
            <v-alert v-if="auth.error" type="error" variant="tonal" class="mb-4">{{ auth.error }}</v-alert>
            <form novalidate @submit.prevent="submit">
              <v-text-field
                v-model="email" data-testid="email" label="Email" type="email"
                autocomplete="email" :error-messages="emailError"
              />
              <v-text-field
                v-model="password" data-testid="password" label="Password" type="password"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" :error-messages="passwordError"
              />
              <v-btn type="submit" color="primary" block :loading="busy" data-testid="submit">
                {{ mode === 'login' ? 'Sign in' : 'Register' }}
              </v-btn>
            </form>
            <v-btn
              block variant="outlined" class="mt-4" prepend-icon="mdi-google"
              :disabled="busy" data-testid="google" @click="google"
            >
              Sign in with Google
            </v-btn>
            <v-btn
              block variant="text" class="mt-2" data-testid="toggle-mode"
              @click="mode = mode === 'login' ? 'register' : 'login'"
            >
              {{ mode === 'login' ? 'Need an account? Register' : 'Have an account? Sign in' }}
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>
