<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useCardChargesStore } from '@/stores/cardCharges'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import { useInstallmentPlansStore } from '@/stores/installmentPlans'
import { formatCents } from '@/domain/money'

const store = useCardChargesStore()
const categories = useCategoriesStore()
const cards = useCreditCardsStore()
const plans = useInstallmentPlansStore()
const route = useRoute()
const { mdAndUp } = useDisplay()

const cardId = computed(() => route.params.cardId as string)
const month = computed(() => (route.query.month as string | undefined) ?? new Date().toISOString().slice(0, 7))
const card = computed(() => cards.resolve(cardId.value))

watch([cardId, month], ([c, m]) => { store.load(c, m); plans.process(c, m) }, { immediate: true })
onBeforeUnmount(() => store.stop())

const headers = [
  { title: 'Date', key: 'date' },
  { title: 'Merchant', key: 'merchant' },
  { title: 'Items', key: 'items', sortable: false },
  { title: 'Total', key: 'totalAmount', align: 'end' as const },
]
const catName = (id: string | null) => (id ? categories.resolve(id).name : '—')
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <v-btn to="/cards" icon="mdi-arrow-left" variant="text" aria-label="Back to cards" data-testid="back-to-cards" />
      <h1 class="text-h5">{{ card.name }} charges · {{ month }}</h1>
      <v-spacer />
      <span class="text-h6" data-testid="month-total">Total: {{ formatCents(store.total) }}</span>
    </div>
    <v-alert v-if="store.error" type="error" class="mb-4" data-testid="charges-error">{{ store.error }}</v-alert>
    <v-alert v-if="plans.processError" type="error" class="mb-4" data-testid="process-error">{{ plans.processError }}</v-alert>
    <v-skeleton-loader v-if="store.loading" type="list-item-two-line@3" />
    <div v-else-if="!store.items.length" class="text-medium-emphasis" data-testid="charges-empty">No charges this month.</div>
    <v-data-table
      v-else-if="mdAndUp" :headers="headers" :items="store.items" density="compact" hide-default-footer
      :items-per-page="-1" :row-props="() => ({ 'data-testid': 'charge-row' })" data-testid="charges-table"
    >
      <template #item.items="{ item }">
        <div v-for="i in item.items" :key="i.itemId">{{ i.description }} · {{ catName(i.categoryId) }} · {{ formatCents(i.amount) }}</div>
      </template>
      <template #item.totalAmount="{ item }">{{ formatCents(item.totalAmount) }}</template>
    </v-data-table>
    <v-list v-else lines="three" data-testid="charges-list">
      <v-list-item v-for="e in store.items" :key="e.id" data-testid="charge-row" :title="e.merchant" :subtitle="e.date">
        <div v-for="i in e.items" :key="i.itemId" class="text-body-2">{{ i.description }} · {{ catName(i.categoryId) }} · {{ formatCents(i.amount) }}</div>
        <template #append><span>{{ formatCents(e.totalAmount) }}</span></template>
      </v-list-item>
    </v-list>
  </v-container>
</template>
