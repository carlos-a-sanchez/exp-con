<script setup lang="ts">
import { useCategoriesStore } from '@/stores/categories'

defineProps<{ modelValue: string | null; label?: string }>()
defineEmits<{ 'update:modelValue': [value: string | null] }>()

const store = useCategoriesStore()
</script>

<template>
  <v-autocomplete
    :model-value="modelValue"
    :items="store.active"
    item-title="name"
    item-value="id"
    :label="label ?? 'Category'"
    clearable
    data-testid="category-selector"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #item="{ props, item }">
      <v-list-item v-bind="props" :prepend-icon="item.raw.icon" :base-color="item.raw.color" />
    </template>
    <template #selection="{ item }">
      <v-icon :icon="store.resolve(item.value).icon" :color="store.resolve(item.value).color" class="mr-2" />
      {{ store.resolve(item.value).name }}
    </template>
  </v-autocomplete>
</template>
