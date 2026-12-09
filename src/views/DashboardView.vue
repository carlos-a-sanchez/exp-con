<script setup lang="ts">
import { computed, watch } from 'vue'
import BudgetSummaryBanner from '@/components/BudgetSummaryBanner.vue'
import CreditCardBalances from '@/components/CreditCardBalances.vue'
import CategoryBudgetCard from '@/components/CategoryBudgetCard.vue'
import { useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useCategoriesStore } from '@/stores/categories'
import { sortBudgetCategories } from '@/domain/monthlyBudget'
import { defaultMonth } from '@/domain/dashboard'

const store = useMonthlyBudgetsStore()
const categories = useCategoriesStore()

const current = computed(() => store.items.find((m) => m.id === store.selected) ?? null)
const sortedCategories = computed(() => sortBudgetCategories(store.categories, (id) => categories.byId.get(id)?.name))
const error = computed(() => store.error ?? categories.error)

watch(() => store.sorted, (months) => {
  if (!months.some((m) => m.id === store.selected)) store.select(defaultMonth(months.map((m) => m.id)))
}, { immediate: true })
</script>

<template>
  <v-container>
    <div class="d-flex align-center flex-wrap ga-2 mb-4">
      <h1 class="text-h5">Dashboard</h1>
      <v-spacer />
      <v-select
        v-if="store.sorted.length" :model-value="store.selected" :items="store.sorted" item-title="id" item-value="id"
        label="Month" density="compact" hide-details style="max-width: 200px" data-testid="month-select"
        @update:model-value="store.select($event)"
      />
    </div>

    <v-alert v-if="error" type="error" class="mb-4" data-testid="dashboard-error">{{ error }}</v-alert>

    <v-skeleton-loader v-if="store.loading" type="list-item@3" />
    <div v-else-if="!store.sorted.length && !error" class="text-center text-medium-emphasis pa-8" data-testid="empty-state">
      <v-icon icon="mdi-calendar-blank-outline" size="48" />
      <p class="my-2">No monthly budgets yet.</p>
      <v-btn to="/budgets" color="primary" data-testid="empty-budgets-link">Go to Budgets</v-btn>
    </div>

    <template v-else-if="current && !error">
      <BudgetSummaryBanner :month="current" />
      <CreditCardBalances :month="current.id" class="mb-4" />
      <h2 class="text-h6 mb-2">Budget categories</h2>
      <p v-if="!store.categories.length" class="text-medium-emphasis" data-testid="empty-categories">This month has no categories yet.</p>
      <v-row v-else data-testid="dashboard-grid">
        <v-col v-for="c in sortedCategories" :key="c.categoryId" cols="12" md="6" lg="4">
          <CategoryBudgetCard :row="c" :category="categories.resolve(c.categoryId)" />
        </v-col>
      </v-row>
    </template>
  </v-container>
</template>
