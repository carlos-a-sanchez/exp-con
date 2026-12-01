<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <v-app>
    <v-main v-if="!auth.ready" class="d-flex align-center justify-center">
      <v-progress-circular indeterminate data-testid="auth-loading" />
    </v-main>
    <router-view v-else />
  </v-app>
</template>
