<script setup lang="ts">
import { ref } from 'vue'
import type { ExpenseItem } from '@shared/types'
import { formatCents } from '@/domain/money'
import CategorySelector from '@/components/CategorySelector.vue'

const props = defineProps<{ item: ExpenseItem; amountError?: boolean }>()
defineEmits<{
  description: [value: string]
  amount: [value: string]
  category: [value: string | null]
  remove: []
}>()
const amountText = ref(formatCents(props.item.amount, false))
</script>

<template>
  <v-card variant="outlined" class="mb-3" data-testid="item-card">
    <v-card-text>
      <v-row dense>
        <v-col cols="12" sm="7">
          <v-text-field
            :model-value="item.description" label="Description" density="compact" hide-details="auto"
            :error-messages="item.description.trim() ? [] : ['Required']" data-testid="item-description"
            @update:model-value="$emit('description', $event)"
          />
        </v-col>
        <v-col cols="12" sm="5">
          <v-text-field
            v-model="amountText" label="Amount" inputmode="decimal" density="compact" prefix="$" hide-details="auto"
            :error-messages="amountError ? ['Enter a valid amount'] : []" data-testid="item-amount"
            @update:model-value="$emit('amount', $event)"
          />
        </v-col>
        <v-col cols="12">
          <CategorySelector regular-only :model-value="item.categoryId" @update:model-value="$emit('category', $event)" />
        </v-col>
      </v-row>
    </v-card-text>
    <v-card-actions>
      <v-spacer />
      <v-btn variant="text" color="error" prepend-icon="mdi-delete" data-testid="item-delete" @click="$emit('remove')">Delete</v-btn>
    </v-card-actions>
  </v-card>
</template>
