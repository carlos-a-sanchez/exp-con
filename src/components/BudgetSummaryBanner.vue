<script setup lang="ts">
import { computed } from 'vue'
import type { MonthlyBudget } from '@shared/types'
import { formatCents } from '@/domain/money'
import { FLAG_COLOR, FLAG_LABEL, summarize } from '@/domain/dashboard'

const props = defineProps<{ month: Pick<MonthlyBudget, 'totalAllocated' | 'totalSpent'> }>()
const s = computed(() => summarize(props.month))
</script>

<template>
  <v-card class="mb-4" data-testid="summary-banner">
    <v-card-text class="d-flex align-center flex-wrap ga-6">
      <div>
        <div class="text-caption text-medium-emphasis">Allocated</div>
        <strong data-testid="summary-allocated">{{ formatCents(s.allocated) }}</strong>
      </div>
      <div>
        <div class="text-caption text-medium-emphasis">Spent</div>
        <strong data-testid="summary-spent">{{ formatCents(s.spent) }}</strong>
      </div>
      <div>
        <div class="text-caption text-medium-emphasis" data-testid="summary-available-label">{{ s.availability.label }}</div>
        <strong data-testid="summary-available">{{ formatCents(s.availability.cents) }}</strong>
      </div>
      <v-chip :color="FLAG_COLOR[s.flag]" data-testid="summary-flag">{{ FLAG_LABEL[s.flag] }}</v-chip>
    </v-card-text>
  </v-card>
</template>
