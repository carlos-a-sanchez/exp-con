<script setup lang="ts">
withDefaults(defineProps<{ modelValue: boolean; title: string; text: string; confirmLabel?: string; loading?: boolean }>(), { confirmLabel: 'Delete', loading: false })
const emit = defineEmits<{ 'update:modelValue': [boolean]; confirm: [] }>()
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="420" persistent @update:model-value="emit('update:modelValue', $event)">
    <v-card data-testid="confirm-delete-dialog">
      <v-card-title>{{ title }}</v-card-title>
      <v-card-text>{{ text }}</v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn autofocus data-testid="confirm-delete-cancel" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn color="error" :loading="loading" data-testid="confirm-delete-confirm" @click="emit('confirm')">{{ confirmLabel }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
