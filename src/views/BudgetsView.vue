<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import CategorySelector from '@/components/CategorySelector.vue'
import { useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useBudgetTemplatesStore } from '@/stores/budgetTemplates'
import { useCategoriesStore } from '@/stores/categories'
import { formatCents } from '@/domain/money'
import { validateAllocation } from '@/domain/monthlyBudget'
import type { MonthSource } from '@/services/monthlyBudgetService'
import type { RagFlag } from '@shared/types'

type Mode = 'template' | 'clone' | 'blank'
const FLAG_COLOR: Record<RagFlag, string> = { GREEN: 'success', YELLOW: 'warning', RED: 'error' }

const store = useMonthlyBudgetsStore()
const templates = useBudgetTemplatesStore()
const categories = useCategoriesStore()
const { xs } = useDisplay()

const dialog = ref(false)
const form = reactive<{ key: string; mode: Mode; templateId: string | null; cloneFrom: string | null }>({
  key: '', mode: 'template', templateId: null, cloneFrom: null,
})
const drafts = reactive<Record<string, string>>({})
const rowErrors = reactive<Record<string, string | null>>({})
const add = reactive<{ categoryId: string | null; amount: string }>({ categoryId: null, amount: '' })

const current = computed(() => store.items.find((m) => m.id === store.selected) ?? null)
const percent = (spent: number, allocated: number) => (allocated > 0 ? Math.min(100, Math.floor((spent * 100) / allocated)) : spent > 0 ? 100 : 0)

watch(() => store.sorted, (months) => {
  if (!months.some((m) => m.id === store.selected)) store.select(months[0]?.id ?? null)
}, { immediate: true })

watch(() => store.categories, (cats) => {
  for (const c of cats) { drafts[c.categoryId] = formatCents(c.allocatedAmount, false); rowErrors[c.categoryId] = null }
}, { immediate: true })

function openDialog() {
  form.key = ''
  form.templateId = templates.sorted[0]?.id ?? null
  form.cloneFrom = store.sorted[0]?.id ?? null
  store.error = null
  dialog.value = true
}

async function create() {
  let source: MonthSource
  if (form.mode === 'template') {
    const t = templates.items.find((i) => i.id === form.templateId)
    source = { kind: 'template', categories: t?.categories ?? [] }
  } else {
    source = form.mode === 'clone' ? { kind: 'clone', from: form.cloneFrom ?? '' } : { kind: 'blank' }
  }
  if (!(await store.create(form.key.trim(), source))) return
  dialog.value = false
  store.select(form.key.trim())
}

async function saveAllocation(categoryId: string) {
  const r = validateAllocation(drafts[categoryId] ?? '')
  rowErrors[categoryId] = 'error' in r ? r.error : null
  if (!('error' in r)) await store.setAllocation(store.selected!, categoryId, drafts[categoryId]!)
}

async function addCategory() {
  if (!add.categoryId || !store.selected) return
  if (await store.addCategory(store.selected, add.categoryId, add.amount)) { add.categoryId = null; add.amount = '' }
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center flex-wrap ga-2 mb-4">
      <h1 class="text-h5">Budgets</h1>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" data-testid="create-month" @click="openDialog">Create month</v-btn>
      <v-btn to="/templates" prepend-icon="mdi-file-table" variant="tonal" data-testid="manage-templates">Manage templates</v-btn>
      <v-btn to="/categories" prepend-icon="mdi-shape" variant="tonal" data-testid="manage-categories">Manage categories</v-btn>
    </div>

    <v-alert v-if="store.error && !dialog" type="error" class="mb-4" data-testid="budget-error">{{ store.error }}</v-alert>

    <v-skeleton-loader v-if="store.loading" type="list-item@3" />
    <div v-else-if="!store.sorted.length && !store.error" class="text-center text-medium-emphasis pa-8" data-testid="empty-state">
      <v-icon icon="mdi-calendar-blank-outline" size="48" />
      <p class="my-2">No monthly budgets yet. Create your first month.</p>
    </div>

    <template v-else-if="store.sorted.length">
      <v-select
        :model-value="store.selected" :items="store.sorted" item-title="id" item-value="id" label="Month"
        data-testid="month-select" @update:model-value="store.select($event)"
      >
        <template #item="{ props, item }">
          <v-list-item v-bind="props">
            <template #append><v-chip size="small" :color="FLAG_COLOR[item.raw.statusFlag]">{{ item.raw.statusFlag }}</v-chip></template>
          </v-list-item>
        </template>
      </v-select>

      <v-card v-if="current" class="mb-4" data-testid="month-total">
        <v-card-text class="d-flex align-center flex-wrap ga-4">
          <div>Allocated: <strong>{{ formatCents(current.totalAllocated) }}</strong></div>
          <div>Spent: <strong>{{ formatCents(current.totalSpent) }}</strong></div>
          <v-chip :color="FLAG_COLOR[current.statusFlag]" size="small">{{ current.statusFlag }}</v-chip>
        </v-card-text>
      </v-card>

      <v-card v-for="c in store.categories" :key="c.categoryId" class="mb-2" :data-testid="`cat-${c.categoryId}`">
        <v-card-text>
          <div class="d-flex align-center mb-2">
            <v-icon :icon="categories.resolve(c.categoryId).icon" :color="categories.resolve(c.categoryId).color" class="mr-2" />
            <span class="text-body-1">{{ categories.resolve(c.categoryId).name }}</span>
            <v-chip v-if="!categories.resolve(c.categoryId).active" size="small" class="ml-2" :data-testid="`inactive-${c.categoryId}`">Inactive</v-chip>
            <v-spacer />
            <v-chip :color="FLAG_COLOR[c.flag]" size="small">{{ c.flag }}</v-chip>
            <v-btn
              icon="mdi-delete" variant="text" :aria-label="`Remove ${categories.resolve(c.categoryId).name}`"
              :disabled="c.spentAmount > 0" :data-testid="`remove-${c.categoryId}`" @click="store.removeCategory(store.selected!, c.categoryId)"
            />
          </div>
          <v-progress-linear :model-value="percent(c.spentAmount, c.allocatedAmount)" :color="FLAG_COLOR[c.flag]" height="8" rounded class="mb-2" />
          <div class="d-flex flex-wrap ga-4 text-body-2 mb-2">
            <span>Allocated {{ formatCents(c.allocatedAmount) }}</span>
            <span>Spent {{ formatCents(c.spentAmount) }}</span>
            <span>Remaining {{ formatCents(c.remainingAmount) }}</span>
          </div>
          <div class="d-flex align-start ga-2">
            <v-text-field
              v-model="drafts[c.categoryId]" label="Allocation" prefix="$" inputmode="decimal" density="compact"
              :error-messages="rowErrors[c.categoryId] ?? undefined" :data-testid="`alloc-${c.categoryId}`"
            />
            <v-btn variant="tonal" :data-testid="`save-${c.categoryId}`" @click="saveAllocation(c.categoryId)">Save</v-btn>
          </div>
        </v-card-text>
      </v-card>

      <v-card v-if="store.selected" variant="outlined" class="mt-4">
        <v-card-text>
          <v-row dense align="start">
            <v-col cols="12" sm="6"><CategorySelector v-model="add.categoryId" :exclude="store.categories.map((c) => c.categoryId)" label="Add category" /></v-col>
            <v-col cols="8" sm="4"><v-text-field v-model="add.amount" label="Amount" prefix="$" inputmode="decimal" data-testid="add-amount" /></v-col>
            <v-col cols="4" sm="2"><v-btn block color="primary" :disabled="!add.categoryId" data-testid="add-category" @click="addCategory">Add</v-btn></v-col>
          </v-row>
        </v-card-text>
      </v-card>
    </template>

    <v-dialog v-model="dialog" max-width="560" :fullscreen="xs">
      <v-card title="Create month">
        <v-card-text>
          <v-alert v-if="store.error" type="error" density="compact" class="mb-3" data-testid="create-error">{{ store.error }}</v-alert>
          <v-text-field v-model="form.key" label="Month (YYYY-MM)" placeholder="2026-12" autofocus data-testid="new-month-key" />
          <v-btn-toggle v-model="form.mode" mandatory divided class="mb-4">
            <v-btn value="template" data-testid="mode-template">Template</v-btn>
            <v-btn value="clone" data-testid="mode-clone">Clone</v-btn>
            <v-btn value="blank" data-testid="mode-blank">Blank</v-btn>
          </v-btn-toggle>
          <v-select v-if="form.mode === 'template'" v-model="form.templateId" :items="templates.sorted" item-title="name" item-value="id" label="Template" data-testid="template-select" />
          <v-select v-else-if="form.mode === 'clone'" v-model="form.cloneFrom" :items="store.sorted" item-title="id" item-value="id" label="Clone from" data-testid="clone-select" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn data-testid="cancel-create" @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" data-testid="confirm-create" @click="create">Create</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
