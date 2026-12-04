<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useDraftsStore } from '@/stores/drafts'
import { formatCents } from '@/domain/money'

const store = useDraftsStore()
const router = useRouter()
</script>

<template>
  <v-container>
    <h1 class="text-h5 mb-4">Drafts</h1>
    <v-alert v-if="store.error" type="error" class="mb-4" data-testid="drafts-error">{{ store.error }}</v-alert>
    <v-skeleton-loader v-if="store.loading" type="list-item-two-line, list-item-two-line" />
    <div v-else-if="!store.items.length" class="text-medium-emphasis" data-testid="drafts-empty">
      No drafts to review. Scan a ticket to create one.
    </div>
    <v-list v-else lines="two">
      <v-list-item
        v-for="d in store.items" :key="d.id" data-testid="draft-row"
        :title="d.merchant" :subtitle="d.date" @click="router.push(`/drafts/${d.id}`)"
      >
        <template #append>
          <v-chip size="small" class="mr-3">{{ d.source === 'AI' ? 'AI' : 'Manual' }}</v-chip>
          <span>{{ formatCents(d.totalAmount) }}</span>
        </template>
      </v-list-item>
    </v-list>
  </v-container>
</template>
