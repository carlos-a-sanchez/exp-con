<script setup lang="ts">
import { computed } from 'vue'
import type { MonthlyBudgetCategory } from '@shared/types'
import { ragFlag } from '@/domain/monthlyBudget'
import { formatCents } from '@/domain/money'
import { FLAG_COLOR, FLAG_LABEL, availability, burnPercent } from '@/domain/dashboard'

const props = defineProps<{
  row: MonthlyBudgetCategory
  category: { name: string; icon: string; color: string; active: boolean }
}>()

const flag = computed(() => ragFlag(props.row.spentAmount, props.row.allocatedAmount))
const percent = computed(() => burnPercent(props.row.spentAmount, props.row.allocatedAmount))
const avail = computed(() => availability(props.row.allocatedAmount, props.row.spentAmount))
</script>

<template>
  <v-card height="100%" :data-testid="`card-${row.categoryId}`">
    <v-card-text>
      <div class="d-flex align-center mb-2">
        <v-icon :icon="category.icon" :color="category.color" class="mr-2" />
        <span class="text-body-1" data-testid="card-name">{{ category.name }}</span>
        <v-chip v-if="!category.active" size="small" class="ml-2" data-testid="card-inactive">Inactive</v-chip>
        <v-spacer />
        <v-chip :color="FLAG_COLOR[flag]" size="small" data-testid="card-flag">{{ FLAG_LABEL[flag] }}</v-chip>
      </div>
      <v-progress-linear
        :model-value="percent" :color="FLAG_COLOR[flag]" height="8" rounded class="mb-2"
        :aria-label="`${category.name} budget used: ${percent}%`" data-testid="card-burn"
      />
      <div class="d-flex flex-wrap ga-4 text-body-2">
        <span>Allocated <strong data-testid="card-allocated">{{ formatCents(row.allocatedAmount) }}</strong></span>
        <span>Utilized <strong data-testid="card-utilized">{{ formatCents(row.spentAmount) }}</strong></span>
        <span><span data-testid="card-available-label">{{ avail.label }}</span> <strong data-testid="card-available">{{ formatCents(avail.cents) }}</strong></span>
      </div>
    </v-card-text>
  </v-card>
</template>
