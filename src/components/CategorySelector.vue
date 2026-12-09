<script setup lang="ts">
import { useCategoriesStore } from '@/stores/categories'
import { isInstallmentCategory } from '@/domain/category'

const props = defineProps<{ modelValue: string | null; label?: string; exclude?: string[]; regularOnly?: boolean; installmentOnly?: boolean }>()
defineEmits<{ 'update:modelValue': [value: string | null] }>()

const store = useCategoriesStore()
</script>

<template>
  <v-autocomplete
    :model-value="modelValue"
    :items="store.active.filter((c) => !props.exclude?.includes(c.id) && !(props.regularOnly && isInstallmentCategory(c)) && !(props.installmentOnly && !isInstallmentCategory(c)))"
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
