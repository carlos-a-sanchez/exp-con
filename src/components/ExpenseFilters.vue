<script setup lang="ts">
import type { ExpenseFilters } from '@/domain/expenseList'

defineProps<{ months: string[] }>()
const filters = defineModel<ExpenseFilters>({ required: true })

const payments = [
  { title: 'Cash', value: 'CASH' },
  { title: 'Debit card', value: 'DEBIT_CARD' },
  { title: 'Credit card', value: 'CREDIT_CARD' },
]
const sources = [{ title: 'AI', value: 'AI' }, { title: 'Manual', value: 'MANUAL' }, { title: 'Installment', value: 'INSTALLMENT' }]
</script>

<template>
  <div class="d-flex flex-wrap ga-3 align-center">
    <v-btn-toggle v-model="filters.status" mandatory density="comfortable" color="primary" data-testid="status-filter">
      <v-btn value="APPROVED" data-testid="status-approved">Approved</v-btn>
      <v-btn value="DRAFT" data-testid="status-draft">Draft</v-btn>
      <v-btn value="ALL" data-testid="status-all">All</v-btn>
    </v-btn-toggle>
    <v-select v-model="filters.month" :items="months" label="Month" clearable hide-details density="compact" style="min-width: 150px" data-testid="month-filter" />
    <v-select v-model="filters.paymentMethod" :items="payments" label="Payment method" clearable hide-details density="compact" style="min-width: 170px" data-testid="payment-filter" />
    <v-select v-model="filters.source" :items="sources" label="Source" clearable hide-details density="compact" style="min-width: 130px" data-testid="source-filter" />
  </div>
</template>
