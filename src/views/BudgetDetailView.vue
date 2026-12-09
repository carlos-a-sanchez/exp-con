<script setup lang="ts">
import { computed, onUnmounted, reactive, watch } from 'vue'
import { useRoute } from 'vue-router'
import CategorySelector from '@/components/CategorySelector.vue'
import { useMonthlyBudgetsStore } from '@/stores/monthlyBudgets'
import { useCategoriesStore } from '@/stores/categories'
import { formatCents } from '@/domain/money'
import { sortBudgetCategories, validateAllocation } from '@/domain/monthlyBudget'
import { FLAG_COLOR, burnPercent, percentSpent } from '@/domain/dashboard'

const route = useRoute()
const store = useMonthlyBudgetsStore()
const categories = useCategoriesStore()

const drafts = reactive<Record<string, string>>({})
const rowErrors = reactive<Record<string, string | null>>({})
const add = reactive<{ categoryId: string | null; amount: string }>({ categoryId: null, amount: '' })

const key = computed(() => String(route.params.month))
const current = computed(() => store.items.find((m) => m.id === key.value) ?? null)
const sortedCategories = computed(() => sortBudgetCategories(store.categories, (id) => categories.byId.get(id)?.name))
const notFound = computed(() => !store.loading && !store.error && !current.value)

watch([key, current], () => {
  const target = current.value ? key.value : null
  if (store.selected !== target) store.select(target)
}, { immediate: true })

onUnmounted(() => store.select(null))

watch(() => store.categories, (cats) => {
  for (const c of cats) { drafts[c.categoryId] = formatCents(c.allocatedAmount, false); rowErrors[c.categoryId] = null }
}, { immediate: true })

async function saveAllocation(categoryId: string) {
  const r = validateAllocation(drafts[categoryId] ?? '')
  rowErrors[categoryId] = 'error' in r ? r.error : null
  if (!('error' in r)) await store.setAllocation(key.value, categoryId, drafts[categoryId]!)
}

async function addCategory() {
  if (!add.categoryId) return
  if (await store.addCategory(key.value, add.categoryId, add.amount)) { add.categoryId = null; add.amount = '' }
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center flex-wrap ga-2 mb-4">
      <v-btn to="/budgets" icon="mdi-arrow-left" variant="text" aria-label="Back to budgets" data-testid="back-to-budgets" />
      <h1 class="text-h5">Budget {{ key }}</h1>
    </div>

    <v-alert v-if="store.error" type="error" class="mb-4" data-testid="budget-error">{{ store.error }}</v-alert>

    <v-skeleton-loader v-if="store.loading" type="list-item@3" />
    <div v-else-if="notFound" class="text-center text-medium-emphasis pa-8" data-testid="month-not-found">
      <v-icon icon="mdi-calendar-remove-outline" size="48" />
      <p class="my-2">Budget {{ key }} was not found.</p>
    </div>

    <template v-else-if="current">
      <v-card class="mb-4" data-testid="month-total">
        <v-card-text class="d-flex align-center flex-wrap ga-4">
          <div>Allocated: <strong>{{ formatCents(current.totalAllocated) }}</strong></div>
          <div>Spent: <strong>{{ formatCents(current.totalSpent) }}</strong> (<span data-testid="percent-month">{{ percentSpent(current.totalSpent, current.totalAllocated) }}%</span>)</div>
          <v-chip :color="FLAG_COLOR[current.statusFlag]" size="small">{{ current.statusFlag }}</v-chip>
        </v-card-text>
      </v-card>

      <v-card v-for="c in sortedCategories" :key="c.categoryId" class="mb-2" :data-testid="`cat-${c.categoryId}`">
        <v-card-text>
          <div class="d-flex align-center mb-2">
            <v-icon :icon="categories.resolve(c.categoryId).icon" :color="categories.resolve(c.categoryId).color" class="mr-2" />
            <span class="text-body-1">{{ categories.resolve(c.categoryId).name }}</span>
            <v-chip v-if="!categories.resolve(c.categoryId).active" size="small" class="ml-2" :data-testid="`inactive-${c.categoryId}`">Inactive</v-chip>
            <v-spacer />
            <v-chip :color="FLAG_COLOR[c.flag]" size="small">{{ c.flag }}</v-chip>
            <v-btn
              icon="mdi-delete" variant="text" :aria-label="`Remove ${categories.resolve(c.categoryId).name}`"
              :disabled="c.spentAmount > 0 || (c.installmentsAmount ?? 0) > 0" :data-testid="`remove-${c.categoryId}`" @click="store.removeCategory(key, c.categoryId)"
            />
          </div>
          <v-progress-linear :model-value="burnPercent(c.spentAmount + (c.installmentsAmount ?? 0), c.allocatedAmount)" :color="FLAG_COLOR[c.flag]" height="8" rounded class="mb-2" />
          <div class="d-flex flex-wrap ga-4 text-body-2 mb-2">
            <span>Allocated {{ formatCents(c.allocatedAmount) }}</span>
            <span>Spent {{ formatCents(c.spentAmount) }} (<span :data-testid="`percent-${c.categoryId}`">{{ percentSpent(c.spentAmount, c.allocatedAmount) }}%</span>)</span>
            <span v-if="c.installmentsAmount" :data-testid="`installments-${c.categoryId}`">Installments {{ formatCents(c.installmentsAmount) }}</span>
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

      <v-card variant="outlined" class="mt-4">
        <v-card-text>
          <v-row dense align="start">
            <v-col cols="12" sm="6"><CategorySelector v-model="add.categoryId" :exclude="store.categories.map((c) => c.categoryId)" label="Add category" /></v-col>
            <v-col cols="8" sm="4"><v-text-field v-model="add.amount" label="Amount" prefix="$" inputmode="decimal" data-testid="add-amount" /></v-col>
            <v-col cols="4" sm="2"><v-btn block color="primary" :disabled="!add.categoryId" data-testid="add-category" @click="addCategory">Add</v-btn></v-col>
          </v-row>
        </v-card-text>
      </v-card>
    </template>
  </v-container>
</template>
