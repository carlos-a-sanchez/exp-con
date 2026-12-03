<script setup lang="ts">
import { useCreditCardsStore } from '@/stores/creditCards'
import type { CreditCardItem } from '@/services/creditCardService'

defineProps<{ modelValue: string | null; label?: string }>()
defineEmits<{ 'update:modelValue': [value: string | null] }>()

const store = useCreditCardsStore()

const filter = (_value: unknown, query: string, item?: { raw: CreditCardItem }) => {
  const c = item?.raw
  const q = query.trim().toLowerCase()
  return !!c && [c.name, c.bank, c.last4].some((s) => s.toLowerCase().includes(q))
}
</script>

<template>
  <v-autocomplete
    :model-value="modelValue"
    :items="store.active"
    item-title="name"
    item-value="id"
    :label="label ?? 'Credit card'"
    :custom-filter="filter"
    clearable
    data-testid="credit-card-selector"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #item="{ props, item }">
      <v-list-item v-bind="props" prepend-icon="mdi-credit-card" :subtitle="`${item.raw.bank} •••• ${item.raw.last4}`" />
    </template>
    <template #selection="{ item }">
      <v-icon icon="mdi-credit-card" class="mr-2" />
      {{ store.resolve(item.value).name }} •••• {{ store.resolve(item.value).last4 }}
    </template>
  </v-autocomplete>
</template>
