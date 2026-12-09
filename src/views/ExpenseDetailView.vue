<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useExpensesStore } from '@/stores/expenses'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import { formatCents } from '@/domain/money'

const store = useExpensesStore()
const categories = useCategoriesStore()
const cards = useCreditCardsStore()
const route = useRoute()

const expense = computed(() => {
  const e = store.get(route.params.expenseId as string)
  return e?.status === 'APPROVED' ? e : undefined
})
const paymentLabels = { CASH: 'Cash', DEBIT_CARD: 'Debit card', CREDIT_CARD: 'Credit card' } as const
</script>

<template>
  <v-container>
    <v-skeleton-loader v-if="store.loading" type="article" />
    <div v-else-if="!expense" data-testid="expense-not-found">
      <p class="mb-4">Expense not found.</p>
      <RouterLink to="/expenses">Back to Expenses</RouterLink>
    </div>
    <template v-else>
      <RouterLink to="/expenses" class="d-inline-block mb-2">Back to Expenses</RouterLink>
      <h1 class="text-h5">{{ expense.merchant.trim() || '(No merchant)' }}</h1>
      <v-chip v-if="expense.source === 'INSTALLMENT'" size="small" class="mb-2" data-testid="installment-label">Installment payment</v-chip>
      <div class="text-medium-emphasis mb-4">
        {{ expense.date }} · {{ expense.paymentMethod ? paymentLabels[expense.paymentMethod] : '—' }}
        <template v-if="expense.paymentMethod === 'CREDIT_CARD' && expense.creditCardId"> · {{ cards.resolve(expense.creditCardId).name }}</template>
      </div>
      <v-list lines="two" data-testid="detail-items">
        <v-list-item v-for="i in expense.items" :key="i.itemId" :title="i.description">
          <template v-if="i.categoryId" #subtitle>
            <v-icon size="small" :color="categories.resolve(i.categoryId).color" :icon="categories.resolve(i.categoryId).icon" />
            {{ categories.resolve(i.categoryId).name }}
          </template>
          <template #append>{{ formatCents(i.amount) }}</template>
        </v-list-item>
      </v-list>
      <div class="text-h6 text-end mt-4" data-testid="detail-total">Total: {{ formatCents(expense.totalAmount) }}</div>
    </template>
  </v-container>
</template>
