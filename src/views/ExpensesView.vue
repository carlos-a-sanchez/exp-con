<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useExpensesStore } from '@/stores/expenses'
import { useCreditCardsStore } from '@/stores/creditCards'
import { useDraftsStore } from '@/stores/drafts'
import { deleteDraftText } from '@/domain/draft'
import { formatCents } from '@/domain/money'
import type { ExpenseListItem } from '@/services/expenseListService'
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog.vue'
import ExpenseFilters from '@/components/ExpenseFilters.vue'
import InstallmentPaymentDialog from '@/components/InstallmentPaymentDialog.vue'
import { useInstallmentPaymentsStore } from '@/stores/installmentPayments'

const store = useExpensesStore()
const cards = useCreditCardsStore()
const drafts = useDraftsStore()
const payments = useInstallmentPaymentsStore()
const payOpen = ref(false)
const target = ref<ExpenseListItem | null>(null)
onMounted(() => payments.start())
onBeforeUnmount(() => payments.stop())
const router = useRouter()
const { mdAndUp } = useDisplay()

const headers = [
  { title: 'Merchant', key: 'merchant', sortable: false },
  { title: 'Description', key: 'description', sortable: false },
  { title: 'Date', key: 'date', sortable: false },
  { title: 'Status', key: 'status', sortable: false },
  { title: 'Source', key: 'source', sortable: false },
  { title: 'Total', key: 'totalAmount', align: 'end' as const, sortable: false },
  { title: '', key: 'actions', align: 'end' as const, sortable: false },
]

const merchant = (e: ExpenseListItem) => e.merchant.trim() || '(No merchant)'
const description = (e: ExpenseListItem) => e.items.map((i) => i.description.trim()).filter(Boolean).join(', ')
const statusLabel = (e: ExpenseListItem) => (e.status === 'APPROVED' ? 'Approved' : 'Draft')
const sourceLabel = (e: ExpenseListItem) => ({ AI: 'AI', MANUAL: 'Manual', INSTALLMENT: 'Installment' })[e.source]
const cardName = (e: ExpenseListItem) => (e.paymentMethod === 'CREDIT_CARD' && e.creditCardId ? cards.resolve(e.creditCardId).name : '')
const onBack = () => (window.history.state?.back ? router.back() : router.push({ name: 'dashboard' }))
const open = (e: ExpenseListItem) => router.push(e.status === 'DRAFT' ? `/drafts/${e.id}` : `/expenses/${e.id}`)
const onDelete = async () => {
  const e = target.value
  target.value = null
  if (e) await drafts.remove(e.id)
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <v-btn icon="mdi-arrow-left" variant="text" aria-label="Back" class="mr-1" data-testid="back" @click="onBack" />
      <h1 class="text-h5">Expenses</h1>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-cash-fast" data-testid="pay-installment" @click="payOpen = true">Pay installment</v-btn>
    </div>
    <InstallmentPaymentDialog v-model="payOpen" />
    <v-alert v-if="drafts.deleteError" type="error" class="mb-4" data-testid="delete-error">{{ drafts.deleteError }}</v-alert>
    <v-alert v-if="store.error" type="error" class="mb-4" data-testid="expenses-error">{{ store.error }}</v-alert>

    <v-expansion-panels v-if="!mdAndUp" class="mb-4">
      <v-expansion-panel title="Filters"><v-expansion-panel-text><ExpenseFilters v-model="store.filters" :months="store.months" /></v-expansion-panel-text></v-expansion-panel>
    </v-expansion-panels>
    <ExpenseFilters v-else v-model="store.filters" :months="store.months" class="mb-4" />

    <v-skeleton-loader v-if="store.loading" type="list-item-two-line@3" />
    <div v-else-if="!store.filtered.length" class="text-medium-emphasis" data-testid="expenses-empty">No expenses match these filters.</div>
    <v-data-table
      v-else-if="mdAndUp" :headers="headers" :items="store.filtered" density="compact" hide-default-footer :items-per-page="-1"
      :row-props="() => ({ 'data-testid': 'expense-row', style: 'cursor: pointer' })" data-testid="expenses-table"
      @click:row="(_: Event, { item }: { item: ExpenseListItem }) => open(item)"
    >
      <template #item.merchant="{ item }">
        {{ merchant(item) }}<span v-if="cardName(item)" class="text-medium-emphasis"> · {{ cardName(item) }}</span>
      </template>
      <template #item.description="{ item }"><span class="text-medium-emphasis">{{ description(item) }}</span></template>
      <template #item.status="{ item }"><v-chip size="small" :color="item.status === 'APPROVED' ? 'success' : undefined">{{ statusLabel(item) }}</v-chip></template>
      <template #item.source="{ item }"><v-chip size="small">{{ sourceLabel(item) }}</v-chip></template>
      <template #item.totalAmount="{ item }">{{ formatCents(item.totalAmount) }}</template>
      <template #item.actions="{ item }">
        <v-btn v-if="item.status === 'DRAFT'" icon="mdi-delete" variant="text" size="small" aria-label="Delete draft" data-testid="delete-row" @click.stop="target = item" />
      </template>
    </v-data-table>
    <v-list v-else lines="two" data-testid="expenses-list">
      <v-list-item
        v-for="e in store.filtered" :key="e.id" data-testid="expense-row" :title="merchant(e)"
        :subtitle="[e.date, cardName(e), description(e)].filter(Boolean).join(' · ')" @click="open(e)"
      >
        <template #append>
          <v-chip size="small" class="mr-1" :color="e.status === 'APPROVED' ? 'success' : undefined">{{ statusLabel(e) }}</v-chip>
          <v-chip size="small" class="mr-3">{{ sourceLabel(e) }}</v-chip>
          <span>{{ formatCents(e.totalAmount) }}</span>
          <v-btn v-if="e.status === 'DRAFT'" icon="mdi-delete" variant="text" size="small" aria-label="Delete draft" data-testid="delete-row" @click.stop="target = e" />
        </template>
      </v-list-item>
    </v-list>

    <ConfirmDeleteDialog
      :model-value="!!target" title="Delete draft?" :text="target ? deleteDraftText(target) : ''" :loading="drafts.deleting"
      @update:model-value="target = null" @confirm="onDelete"
    />

    <div class="text-h6 text-end mt-4" data-testid="expenses-total">Total: {{ formatCents(store.total) }}</div>
  </v-container>
</template>
