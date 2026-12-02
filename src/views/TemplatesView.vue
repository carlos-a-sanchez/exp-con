<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useDisplay } from 'vuetify'
import CategorySelector from '@/components/CategorySelector.vue'
import { useBudgetTemplatesStore } from '@/stores/budgetTemplates'
import { useCategoriesStore } from '@/stores/categories'
import { templateTotal } from '@/domain/budgetTemplate'
import { formatCents, parseCents, sumCents } from '@/domain/money'
import type { BudgetTemplateCategory } from '@shared/types'

interface Row { key: number; categoryId: string | null; amountText: string; error: string | null }

const store = useBudgetTemplatesStore()
const categories = useCategoriesStore()
const { xs } = useDisplay()
const dialog = ref(false)
const editingId = ref<string | null>(null)
const deletingId = ref<string | null>(null)
const form = reactive<{ name: string; rows: Row[] }>({ name: '', rows: [] })
let nextKey = 0

const newRow = (categoryId: string | null = null, cents = 0): Row =>
  ({ key: nextKey++, categoryId, amountText: categoryId ? formatCents(cents, false) : '', error: null })
const chosen = computed(() => form.rows.map((r) => r.categoryId).filter((id): id is string => !!id))
const formTotal = computed(() => formatCents(sumCents(form.rows.map((r) => parseCents(r.amountText) ?? 0))))
const count = (rows: BudgetTemplateCategory[]) => `${rows.length} ${rows.length === 1 ? 'category' : 'categories'}`

function open(id: string | null) {
  const t = id ? store.items.find((i) => i.id === id) : null
  editingId.value = id
  form.name = t?.name ?? ''
  form.rows = (t?.categories ?? []).map((c) => newRow(c.categoryId, c.defaultAmount))
  store.error = null
  dialog.value = true
}

function save() {
  const rows = form.rows.filter((r) => r.categoryId)
  const categoriesOut: BudgetTemplateCategory[] = []
  for (const r of rows) {
    const cents = parseCents(r.amountText)
    r.error = cents === null ? 'Enter a valid amount, e.g. 12.50.' : null
    if (cents !== null) categoriesOut.push({ categoryId: r.categoryId!, defaultAmount: cents })
  }
  if (rows.some((r) => r.error)) return
  const input = { name: form.name, categories: categoriesOut }
  const id = editingId.value
  if (store.validate(input, id ?? undefined)) return
  dialog.value = false
  return id ? store.update(id, input) : store.create(input)
}

function confirmDelete() {
  const id = deletingId.value
  deletingId.value = null
  if (id) return store.remove(id)
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <h1 class="text-h5">Templates</h1>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" data-testid="add-template" @click="open(null)">Add</v-btn>
    </div>

    <v-alert v-if="store.error && !dialog" type="error" class="mb-4" data-testid="template-error">{{ store.error }}</v-alert>

    <v-skeleton-loader v-if="store.loading" type="list-item@3" />
    <v-list v-else-if="store.sorted.length" data-testid="template-list">
      <v-list-item
        v-for="t in store.sorted" :key="t.id" :title="t.name"
        :subtitle="`${count(t.categories)} · ${formatCents(templateTotal(t.categories))}`" :data-testid="`template-${t.id}`"
      >
        <template #append>
          <v-btn icon="mdi-pencil" variant="text" :aria-label="`Edit ${t.name}`" :data-testid="`edit-${t.id}`" @click="open(t.id)" />
          <v-btn icon="mdi-delete" variant="text" :aria-label="`Delete ${t.name}`" :data-testid="`delete-${t.id}`" @click="deletingId = t.id" />
        </template>
      </v-list-item>
    </v-list>
    <div v-else-if="!store.error" class="text-center text-medium-emphasis pa-8" data-testid="empty-state">
      <v-icon icon="mdi-file-table-outline" size="48" />
      <p class="my-2">No templates yet. Create your first one.</p>
    </div>

    <v-dialog v-model="dialog" max-width="640" :fullscreen="xs">
      <v-card :title="editingId ? 'Edit template' : 'New template'">
        <v-card-text>
          <v-alert v-if="store.error" type="error" density="compact" class="mb-3" data-testid="form-error">{{ store.error }}</v-alert>
          <v-text-field v-model="form.name" label="Name" autofocus data-testid="template-name" />
          <div v-for="r in form.rows" :key="r.key" class="mb-2" :data-testid="r.categoryId ? `row-${r.categoryId}` : 'row-pending'">
            <v-row dense align="start">
              <v-col cols="12" sm="6" class="d-flex align-center">
                <CategorySelector
                  v-if="!r.categoryId" :model-value="null" :exclude="chosen" label="Category"
                  @update:model-value="r.categoryId = $event; r.amountText = $event ? '0.00' : ''"
                />
                <template v-else>
                  <v-icon :icon="categories.resolve(r.categoryId).icon" :color="categories.resolve(r.categoryId).color" class="mr-2" />
                  <span>{{ categories.resolve(r.categoryId).name }}</span>
                  <v-chip v-if="!categories.resolve(r.categoryId).active" size="small" class="ml-2" :data-testid="`inactive-${r.categoryId}`">Inactive</v-chip>
                </template>
              </v-col>
              <v-col cols="9" sm="4">
                <v-text-field
                  v-if="r.categoryId" v-model="r.amountText" label="Default amount" prefix="$" inputmode="decimal" density="compact"
                  :error-messages="r.error ?? undefined" :data-testid="`amount-${r.categoryId}`"
                />
              </v-col>
              <v-col cols="3" sm="2" class="text-right">
                <v-btn icon="mdi-close" variant="text" aria-label="Remove category" :data-testid="r.categoryId ? `remove-${r.categoryId}` : 'remove-pending'" @click="form.rows = form.rows.filter((x) => x !== r)" />
              </v-col>
            </v-row>
          </div>
          <v-btn prepend-icon="mdi-plus" variant="tonal" data-testid="add-row" @click="form.rows.push(newRow())">Add category</v-btn>
          <div class="text-body-1 mt-4" data-testid="form-total">Total: {{ formTotal }}</div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn data-testid="cancel-template" @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" data-testid="save-template" @click="save">Save</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog :model-value="!!deletingId" max-width="400" @update:model-value="deletingId = null">
      <v-card title="Delete template?" text="Existing monthly budgets are not affected.">
        <v-card-actions>
          <v-spacer />
          <v-btn data-testid="cancel-delete" @click="deletingId = null">Cancel</v-btn>
          <v-btn color="error" data-testid="confirm-delete" @click="confirmDelete">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
