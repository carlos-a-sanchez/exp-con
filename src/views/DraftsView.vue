<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDraftsStore } from '@/stores/drafts'
import { deleteDraftText, selectEmptyDrafts } from '@/domain/draft'
import { formatCents } from '@/domain/money'
import type { DraftItem } from '@/services/expenseDraftService'
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog.vue'

const store = useDraftsStore()
const router = useRouter()
const route = useRoute()
const target = ref<DraftItem | null>(null)
const confirmBulk = ref(false)
const emptyCount = computed(() => selectEmptyDrafts(store.items).length)

const onDelete = async () => {
  const d = target.value
  target.value = null
  if (d) await store.remove(d.id)
}
const onBulk = async () => {
  confirmBulk.value = false
  await store.removeEmpty()
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <h1 class="text-h5">Drafts</h1>
      <v-spacer />
      <v-btn variant="text" :disabled="!emptyCount || store.deleting" data-testid="delete-empty" @click="confirmBulk = true">Delete empty drafts</v-btn>
    </div>
    <v-alert v-if="route.query.approved" type="success" class="mb-4" closable data-testid="approved-notice">Expense approved.</v-alert>
    <v-alert v-if="route.query.deleted" type="success" class="mb-4" closable data-testid="deleted-notice">Draft deleted.</v-alert>
    <v-alert v-if="store.deleteError" type="error" class="mb-4" data-testid="delete-error">{{ store.deleteError }}</v-alert>
    <v-alert v-if="store.error" type="error" class="mb-4" data-testid="drafts-error">{{ store.error }}</v-alert>
    <v-skeleton-loader v-if="store.loading" type="list-item-two-line, list-item-two-line" />
    <div v-else-if="!store.items.length" class="text-medium-emphasis" data-testid="drafts-empty">
      No drafts to review. Scan a ticket to create one.
    </div>
    <v-list v-else lines="two">
      <v-list-item
        v-for="d in store.items" :key="d.id" data-testid="draft-row"
        :title="d.merchant.trim() || '(No merchant)'" :subtitle="d.date" @click="router.push(`/drafts/${d.id}`)"
      >
        <template #append>
          <v-chip size="small" class="mr-3">{{ d.source === 'AI' ? 'AI' : 'Manual' }}</v-chip>
          <span>{{ formatCents(d.totalAmount) }}</span>
          <v-btn icon="mdi-delete" variant="text" size="small" aria-label="Delete draft" data-testid="delete-row" @click.stop="target = d" />
        </template>
      </v-list-item>
    </v-list>
    <ConfirmDeleteDialog
      :model-value="!!target" title="Delete draft?" :text="target ? deleteDraftText(target) : ''" :loading="store.deleting"
      @update:model-value="target = null" @confirm="onDelete"
    />
    <ConfirmDeleteDialog
      v-model="confirmBulk" title="Delete empty drafts?" :text="`${emptyCount} draft(s) with no items and no merchant will be deleted. This cannot be undone.`"
      confirm-label="Delete" :loading="store.deleting" @confirm="onBulk"
    />
  </v-container>
</template>
