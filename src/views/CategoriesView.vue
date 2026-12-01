<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useCategoriesStore } from '@/stores/categories'
import { CATEGORY_COLORS, CATEGORY_ICONS, DEFAULT_COLOR, DEFAULT_ICON } from '@/domain/category'

const store = useCategoriesStore()
const dialog = ref(false)
const editingId = ref<string | null>(null)
const form = reactive({ name: '', icon: DEFAULT_ICON, color: DEFAULT_COLOR })
const deletingId = ref<string | null>(null)

function openCreate() {
  editingId.value = null
  Object.assign(form, { name: '', icon: DEFAULT_ICON, color: DEFAULT_COLOR })
  store.error = null
  dialog.value = true
}

function openEdit(id: string) {
  const c = store.resolve(id)
  editingId.value = id
  Object.assign(form, { name: c.name, icon: c.icon, color: c.color })
  store.error = null
  dialog.value = true
}

async function save() {
  const ok = editingId.value
    ? await store.update(editingId.value, { ...form })
    : await store.create({ ...form })
  if (ok) dialog.value = false
}

async function confirmDelete() {
  if (deletingId.value) await store.deactivate(deletingId.value)
  deletingId.value = null
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <h1 class="text-h5">Categories</h1>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" data-testid="add-category" @click="openCreate">Add</v-btn>
    </div>

    <v-alert v-if="store.error && !dialog" type="error" class="mb-4" data-testid="category-error">{{ store.error }}</v-alert>

    <v-skeleton-loader v-if="store.loading" type="list-item@3" />
    <v-list v-else-if="store.active.length" data-testid="category-list">
      <v-list-item v-for="c in store.active" :key="c.id" :title="c.name" :data-testid="`category-${c.id}`">
        <template #prepend><v-icon :icon="c.icon" :color="c.color" /></template>
        <template #append>
          <v-btn icon="mdi-pencil" variant="text" :aria-label="`Edit ${c.name}`" :data-testid="`edit-${c.id}`" @click="openEdit(c.id)" />
          <v-btn icon="mdi-delete" variant="text" :aria-label="`Delete ${c.name}`" :data-testid="`delete-${c.id}`" @click="deletingId = c.id" />
        </template>
      </v-list-item>
    </v-list>
    <div v-else-if="!store.error" class="text-center text-medium-emphasis pa-8" data-testid="empty-state">
      <v-icon icon="mdi-shape-outline" size="48" />
      <p class="my-2">No categories yet.</p>
    </div>

    <v-dialog v-model="dialog" max-width="480">
      <v-card :title="editingId ? 'Edit category' : 'New category'">
        <v-card-text>
          <v-alert v-if="store.error" type="error" density="compact" class="mb-3" data-testid="form-error">{{ store.error }}</v-alert>
          <v-text-field v-model="form.name" label="Name" autofocus data-testid="category-name" @keyup.enter="save" />
          <div class="text-caption mb-1">Icon</div>
          <v-btn-toggle v-model="form.icon" mandatory divided class="flex-wrap h-auto mb-3" data-testid="icon-picker">
            <v-btn v-for="i in CATEGORY_ICONS" :key="i" :value="i" :icon="i" :aria-label="i" />
          </v-btn-toggle>
          <div class="text-caption mb-1">Color</div>
          <v-chip-group v-model="form.color" mandatory data-testid="color-picker">
            <v-chip v-for="c in CATEGORY_COLORS" :key="c" :value="c" :color="c" :aria-label="c" filter variant="flat" />
          </v-chip-group>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" data-testid="save-category" @click="save">Save</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog :model-value="!!deletingId" max-width="400" @update:model-value="deletingId = null">
      <v-card title="Delete category?" text="It will be hidden from selectors; existing budgets and expenses keep referencing it.">
        <v-card-actions>
          <v-spacer />
          <v-btn @click="deletingId = null">Cancel</v-btn>
          <v-btn color="error" data-testid="confirm-delete" @click="confirmDelete">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
