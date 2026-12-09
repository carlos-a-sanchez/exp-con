<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import type { PaymentMethod } from '@shared/types'
import { useDraftsStore } from '@/stores/drafts'
import { useCategoriesStore } from '@/stores/categories'
import {
  addItem, removeItem, setDate, setItemAmount, setItemCategory, setItemDescription, setPaymentMethod, validateDraft,
} from '@/domain/draft'
import { deleteDraftText } from '@/domain/draft'
import { formatCents } from '@/domain/money'
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog.vue'
import CreditCardSelector from '@/components/CreditCardSelector.vue'
import DraftItemCard from '@/components/DraftItemCard.vue'
import ReceiptImagePane from '@/components/ReceiptImagePane.vue'

const store = useDraftsStore()
const categories = useCategoriesStore()
const route = useRoute()
const router = useRouter()
const { mdAndUp } = useDisplay()
const amountErrors = reactive<Record<string, boolean>>({})
const dateError = reactive({ value: false })
const confirmDelete = ref(false)

watch(() => route.params.expenseId as string, (id) => store.open(id), { immediate: true })
onBeforeUnmount(() => store.close())

const issues = computed(() => (store.draft ? validateDraft(store.draft, categories.active.map((c) => c.id), categories.items.filter((c) => c.isInstallment).map((c) => c.id)) : []))
const methods: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'DEBIT_CARD', label: 'Debit Card' },
  { value: 'CREDIT_CARD', label: 'Credit Card' },
]

const onAmount = (id: string, text: string) => { amountErrors[id] = !store.edit((d) => setItemAmount(d, id, text)) }
const onDate = (text: string) => { dateError.value = !store.edit((d) => setDate(d, text)) }
const onBack = () => (window.history.state?.back ? router.back() : router.push({ name: 'drafts' }))
const onApprove = async () => { if (await store.approve()) await router.push({ name: 'drafts', query: { approved: '1' } }) }
const onDelete = async () => {
  confirmDelete.value = false
  if (store.draft && (await store.remove(store.draft.id))) await router.push({ name: 'drafts', query: { deleted: '1' } })
}
</script>

<template>
  <v-container>
    <v-alert v-if="store.notFound" type="warning" data-testid="draft-not-found">
      Draft not found.
      <template #append><v-btn to="/drafts" variant="text">Back to drafts</v-btn></template>
    </v-alert>
    <v-skeleton-loader v-else-if="!store.draft" type="article, list-item-two-line" />
    <template v-else>
      <div class="d-flex align-center mb-4">
        <v-btn icon="mdi-arrow-left" variant="text" aria-label="Back" class="mr-1" data-testid="back" @click="onBack" />
        <h1 class="text-h5">Review draft</h1>
        <v-spacer />
        <v-btn v-if="!mdAndUp" icon="mdi-delete" variant="text" aria-label="Delete draft" data-testid="delete-draft" @click="confirmDelete = true" />
      </div>
      <v-alert v-if="store.deleteError" type="error" class="mb-4" data-testid="delete-error">{{ store.deleteError }}</v-alert>
      <ConfirmDeleteDialog
        v-model="confirmDelete" title="Delete draft?" :text="deleteDraftText(store.draft)" :loading="store.deleting" @confirm="onDelete"
      />
      <v-alert v-if="store.saveError" type="error" class="mb-4" data-testid="save-error">{{ store.saveError }}</v-alert>
      <v-row :data-testid="mdAndUp && store.draft.receiptImageUrl ? 'split-pane' : 'stacked'">
        <v-col v-if="store.draft.receiptImageUrl" cols="12" md="5">
          <ReceiptImagePane :path="store.draft.receiptImageUrl" :compact="!mdAndUp" />
        </v-col>
        <v-col cols="12" :md="store.draft.receiptImageUrl ? 7 : 12">
          <v-row dense>
            <v-col cols="12" sm="7">
              <v-text-field
                :model-value="store.draft.merchant" label="Merchant" hide-details="auto"
                :error-messages="store.draft.merchant.trim() ? [] : ['Required']" data-testid="merchant-input"
                @update:model-value="store.edit((d) => ({ ...d, merchant: $event }))"
              />
            </v-col>
            <v-col cols="12" sm="5">
              <v-text-field
                :model-value="store.draft.date" label="Date (YYYY-MM-DD)" hide-details="auto"
                :error-messages="dateError.value ? ['Enter a valid date'] : []" data-testid="date-input"
                @update:model-value="onDate"
              />
            </v-col>
          </v-row>

          <h2 class="text-subtitle-1 mt-4 mb-2">Items</h2>
          <DraftItemCard
            v-for="it in store.draft.items" :key="it.itemId" :item="it" :amount-error="amountErrors[it.itemId]"
            @description="store.edit((d) => setItemDescription(d, it.itemId, $event))"
            @amount="onAmount(it.itemId, $event)"
            @category="store.edit((d) => setItemCategory(d, it.itemId, $event))"
            @remove="store.edit((d) => removeItem(d, it.itemId))"
          />
          <v-btn prepend-icon="mdi-plus" variant="tonal" data-testid="add-item" @click="store.edit((d) => addItem(d))">Add item</v-btn>

          <div class="text-h6 mt-4" data-testid="total">Total: {{ formatCents(store.draft.totalAmount) }}</div>

          <h2 class="text-subtitle-1 mt-4 mb-2">Payment method</h2>
          <v-btn-toggle
            :model-value="store.draft.paymentMethod" color="primary" divided class="mb-3"
            @update:model-value="store.edit((d) => setPaymentMethod(d, $event))"
          >
            <v-btn v-for="m in methods" :key="m.value" :value="m.value" :data-testid="`pm-${m.value}`">{{ m.label }}</v-btn>
          </v-btn-toggle>
          <CreditCardSelector
            v-if="store.draft.paymentMethod === 'CREDIT_CARD'" :model-value="store.draft.creditCardId"
            @update:model-value="store.edit((d) => ({ ...d, creditCardId: $event }))"
          />

          <ul v-if="issues.length" class="text-medium-emphasis my-3" data-testid="approval-issues">
            <li v-for="i in issues" :key="i">{{ i }}</li>
          </ul>
          <v-alert v-if="store.approveError" type="error" class="my-3" data-testid="approve-error">{{ store.approveError }}</v-alert>
          <v-btn
            color="primary" :disabled="issues.length > 0 || store.approving" :loading="store.approving"
            data-testid="approve" class="mt-2" @click="onApprove"
          >Approve</v-btn>
          <v-btn v-if="mdAndUp" color="error" variant="text" class="mt-2 ml-2" data-testid="delete-draft" @click="confirmDelete = true">Delete</v-btn>
        </v-col>
      </v-row>
    </template>
  </v-container>
</template>
