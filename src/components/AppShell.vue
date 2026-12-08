<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useAuthStore } from '@/stores/auth'
import { useDraftsStore } from '@/stores/drafts'
import { destinations } from './navigation'

const { mdAndUp } = useDisplay()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const drafts = useDraftsStore()

const activeNav = computed(() => destinations.find((d) => route.path === d.to || route.path.startsWith(`${d.to}/`))?.to ?? route.path)
const identity = computed(() => auth.user?.displayName || auth.user?.email || '')

async function createManual() {
  const id = await drafts.createManual()
  if (id) await router.push(`/drafts/${id}`)
}

async function signOut() {
  await auth.signOut()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <v-navigation-drawer v-if="mdAndUp" permanent data-testid="nav-drawer">
    <v-list nav>
      <v-list-item
        v-for="d in destinations" :key="d.key" :to="d.to" :active="activeNav === d.to" :prepend-icon="d.icon"
        :title="d.label" :data-testid="`nav-${d.key}`"
      />
    </v-list>
  </v-navigation-drawer>

  <v-app-bar flat>
    <v-app-bar-title>Expense Control</v-app-bar-title>
    <v-btn
      v-if="mdAndUp" prepend-icon="mdi-pencil-plus" variant="tonal" class="mr-2" :loading="drafts.creating"
      data-testid="manual-expense" @click="createManual"
    >Manual expense</v-btn>
    <v-menu>
      <template #activator="{ props }">
        <v-btn v-bind="props" icon="mdi-account-circle" data-testid="user-menu" aria-label="User menu" />
      </template>
      <v-list>
        <v-list-item :title="identity" data-testid="user-identity" />
        <v-list-item prepend-icon="mdi-logout" title="Sign out" data-testid="sign-out" @click="signOut" />
      </v-list>
    </v-menu>
  </v-app-bar>

  <v-main>
    <router-view />
  </v-main>

  <v-btn
    v-if="!mdAndUp" icon="mdi-pencil-plus" size="small" color="secondary" elevation="6" aria-label="Manual expense"
    :loading="drafts.creating" class="position-fixed" style="right: 16px; bottom: 72px; z-index: 1005"
    data-testid="manual-expense" @click="createManual"
  />
  <v-snackbar :model-value="!!drafts.createError" color="error" data-testid="manual-error" @update:model-value="drafts.createError = null">
    {{ drafts.createError }}
  </v-snackbar>

  <v-bottom-navigation v-if="!mdAndUp" grow data-testid="bottom-nav" :model-value="activeNav">
    <template v-for="d in destinations" :key="d.key">
      <v-btn
        v-if="d.key === 'scan'" :to="d.to" :value="d.to" icon="mdi-camera-plus" color="primary"
        variant="flat" size="large" elevation="6" class="align-self-center" data-testid="scan-fab"
        :aria-label="d.label"
      />
      <v-btn v-else :to="d.to" :value="d.to" :active="activeNav === d.to" :data-testid="`nav-${d.key}`">
        <v-icon>{{ d.icon }}</v-icon>
        <span>{{ d.label }}</span>
      </v-btn>
    </template>
  </v-bottom-navigation>
</template>
