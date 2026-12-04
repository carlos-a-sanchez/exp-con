<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useReceiptsStore } from '@/stores/receipts'
import { RECEIPT_ACCEPT } from '@/domain/receipt'
import { formatCents } from '@/domain/money'

const store = useReceiptsStore()
const router = useRouter()
const picked = ref<File | File[] | null>(null)
const busy = computed(() => store.status === 'uploading' || store.status === 'extracting')

async function onPick(value: File | File[] | null) {
  const file = Array.isArray(value) ? value[0] : value
  if (!file) return
  await store.submit(file)
  picked.value = null
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <h1 class="text-h5">Scan Ticket</h1>
      <v-spacer />
      <v-btn variant="tonal" prepend-icon="mdi-file-document-edit" data-testid="view-drafts" @click="router.push('/drafts')">Drafts</v-btn>
    </div>
    <v-file-input
      v-model="picked"
      data-testid="receipt-input"
      label="Take a photo or upload a receipt"
      prepend-icon="mdi-camera"
      :accept="RECEIPT_ACCEPT"
      capture="environment"
      :disabled="busy"
      @update:model-value="onPick"
    />
    <div v-if="store.fileError" data-testid="file-error" class="text-error mb-2">{{ store.fileError }}</div>
    <v-skeleton-loader v-if="busy" type="article, list-item-two-line, list-item-two-line" />
    <v-alert v-if="store.status === 'error'" data-testid="error-alert" type="warning" class="mt-4">
      {{ store.error }}
      <template #append>
        <v-btn data-testid="try-again" variant="text" @click="store.retry()">Try Again</v-btn>
      </template>
    </v-alert>
    <v-card v-if="store.status === 'success' && store.result" data-testid="success-card" class="mt-4">
      <v-card-title>Receipt scanned</v-card-title>
      <v-card-text>{{ store.result.merchant }} - {{ formatCents(store.result.totalAmount) }}</v-card-text>
      <v-card-actions>
        <v-btn color="primary" data-testid="review-draft" @click="router.push(`/drafts/${store.result.expenseId}`)">Review draft</v-btn>
      </v-card-actions>
    </v-card>
  </v-container>
</template>
