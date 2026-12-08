<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog.vue'
import { useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useBudgetTemplatesStore } from '@/stores/budgetTemplates'
import { formatCents } from '@/domain/money'
import { canDeleteMonth } from '@/domain/monthlyBudget'
import type { MonthlyBudgetItem, MonthSource } from '@/services/monthlyBudgetService'
import { FLAG_COLOR } from '@/domain/dashboard'

type Mode = 'template' | 'clone' | 'blank'

const store = useMonthlyBudgetsStore()
const templates = useBudgetTemplatesStore()
const router = useRouter()
const { xs, mdAndUp } = useDisplay()

const dialog = ref(false)
const target = ref<MonthlyBudgetItem | null>(null)
const form = reactive<{ key: string; mode: Mode; templateId: string | null; cloneFrom: string | null }>({
  key: '', mode: 'template', templateId: null, cloneFrom: null,
})

const headers = [
  { title: 'Month', key: 'id' },
  { title: 'Allocated', key: 'totalAllocated', align: 'end' as const },
  { title: 'Spent', key: 'totalSpent', align: 'end' as const },
  { title: 'Remaining', key: 'remaining', align: 'end' as const },
  { title: 'Status', key: 'statusFlag' },
  { title: '', key: 'actions', sortable: false, align: 'end' as const },
]
const rows = computed(() => store.sorted.map((m) => ({ ...m, remaining: m.totalAllocated - m.totalSpent })))
const deletable = (m: MonthlyBudgetItem) => canDeleteMonth(m, false)
const open = (id: string) => router.push(`/budgets/${id}`)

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
  if (await store.create(form.key.trim(), source)) dialog.value = false
}

async function onDelete() {
  if (target.value) await store.remove(target.value.id)
  target.value = null
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center flex-wrap ga-2 mb-4">
      <h1 class="text-h5">Budgets</h1>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" data-testid="create-month" @click="openDialog">Add budget</v-btn>
      <v-btn to="/templates" prepend-icon="mdi-file-table" variant="tonal" data-testid="manage-templates">Manage templates</v-btn>
      <v-btn to="/categories" prepend-icon="mdi-shape" variant="tonal" data-testid="manage-categories">Manage categories</v-btn>
    </div>

    <v-alert v-if="store.error && !dialog" type="error" class="mb-4" data-testid="budget-error">{{ store.error }}</v-alert>

    <v-skeleton-loader v-if="store.loading" type="list-item@3" />
    <div v-else-if="!rows.length && !store.error" class="text-center text-medium-emphasis pa-8" data-testid="empty-state">
      <v-icon icon="mdi-calendar-blank-outline" size="48" />
      <p class="my-2">No monthly budgets yet. Add your first budget.</p>
    </div>

    <v-data-table
      v-else-if="rows.length && mdAndUp" :headers="headers" :items="rows" item-value="id" hide-default-footer :items-per-page="-1"
      :row-props="({ item }: { item: MonthlyBudgetItem }) => ({ 'data-testid': `month-row-${item.id}`, style: 'cursor: pointer' })"
      data-testid="budgets-table" @click:row="(_: Event, { item }: { item: MonthlyBudgetItem }) => open(item.id)"
    >
      <template #item.totalAllocated="{ item }">{{ formatCents(item.totalAllocated) }}</template>
      <template #item.totalSpent="{ item }">{{ formatCents(item.totalSpent) }}</template>
      <template #item.remaining="{ item }">{{ formatCents(item.remaining) }}</template>
      <template #item.statusFlag="{ item }"><v-chip size="small" :color="FLAG_COLOR[item.statusFlag]">{{ item.statusFlag }}</v-chip></template>
      <template #item.actions="{ item }">
        <v-btn
          icon="mdi-delete" variant="text" size="small" :aria-label="`Delete ${item.id}`" :disabled="!deletable(item)"
          :data-testid="`delete-${item.id}`" @click.stop="target = item"
        />
      </template>
    </v-data-table>
    <v-list v-else-if="rows.length" lines="two" data-testid="budgets-list">
      <v-list-item
        v-for="m in rows" :key="m.id" :data-testid="`month-row-${m.id}`" :title="m.id"
        :subtitle="`Allocated ${formatCents(m.totalAllocated)} · Spent ${formatCents(m.totalSpent)} · Remaining ${formatCents(m.remaining)}`"
        @click="open(m.id)"
      >
        <template #append>
          <v-chip size="small" :color="FLAG_COLOR[m.statusFlag]">{{ m.statusFlag }}</v-chip>
          <v-btn
            icon="mdi-delete" variant="text" size="small" :aria-label="`Delete ${m.id}`" :disabled="!deletable(m)"
            :data-testid="`delete-${m.id}`" @click.stop="target = m"
          />
        </template>
      </v-list-item>
    </v-list>

    <ConfirmDeleteDialog
      :model-value="!!target" title="Delete budget?" :text="target ? `Delete the budget for ${target.id} and all its category allocations? This cannot be undone.` : ''"
      @update:model-value="target = null" @confirm="onDelete"
    />

    <v-dialog v-model="dialog" max-width="560" :fullscreen="xs">
      <v-card title="Add budget">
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
