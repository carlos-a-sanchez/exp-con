<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import CategorySelector from '@/components/CategorySelector.vue'
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog.vue'
import { useCategoriesStore } from '@/stores/categories'
import { useCreditCardsStore } from '@/stores/creditCards'
import { useInstallmentPlansStore } from '@/stores/installmentPlans'
import { formatCents } from '@/domain/money'
import type { InstallmentPlanRawInput } from '@/domain/installments'
import type { InstallmentPlanItem } from '@/services/installmentPlanService'

const store = useInstallmentPlansStore()
const categories = useCategoriesStore()
const cards = useCreditCardsStore()
const route = useRoute()
const { mdAndUp } = useDisplay()

const cardId = computed(() => String(route.params.cardId))
const card = computed(() => cards.byId.get(cardId.value) ?? null)
const notFound = computed(() => !cards.loading && !cards.error && !card.value)
const dialog = ref(false)
const editing = ref<InstallmentPlanItem | null>(null)
const deletingId = ref<string | null>(null)
const blank = (): InstallmentPlanRawInput => ({ description: '', totalAmount: '', totalMonths: '', linkedCategoryId: null })
const form = reactive<InstallmentPlanRawInput>(blank())
const locked = computed(() => !!editing.value?.lastProcessedMonth)

watch(cardId, (id) => {
  store.load(id)
  store.process(id, new Date().toISOString().slice(0, 7))
}, { immediate: true })
onBeforeUnmount(() => store.stop())

const headers = [
  { title: 'Description', key: 'description' },
  { title: 'Category', key: 'linkedCategoryId', sortable: false },
  { title: 'Monthly', key: 'monthlyAmount', align: 'end' as const },
  { title: 'Remaining', key: 'remainingMonths', align: 'end' as const },
  { title: 'Total', key: 'totalAmount', align: 'end' as const },
  { title: '', key: 'actions', sortable: false, align: 'end' as const },
]
const cat = (id: string) => categories.resolve(id)

function openCreate() {
  editing.value = null
  Object.assign(form, blank())
  store.error = null
  store.fieldErrors = {}
  dialog.value = true
}

function openEdit(p: InstallmentPlanItem) {
  editing.value = p
  Object.assign(form, {
    description: p.description, totalAmount: formatCents(p.totalAmount, false), totalMonths: String(p.totalMonths), linkedCategoryId: p.linkedCategoryId,
  })
  store.error = null
  store.fieldErrors = {}
  dialog.value = true
}

async function save() {
  const p = editing.value
  const ok = await (p ? store.update(p.id, { ...form }) : store.create({ ...form }))
  if (ok) dialog.value = false
}

function confirmDelete() {
  const id = deletingId.value
  deletingId.value = null
  if (id) return store.archive(id)
}
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <v-btn to="/cards" icon="mdi-arrow-left" variant="text" aria-label="Back to cards" data-testid="back-to-cards" />
      <h1 class="text-h5">{{ card ? `${card.name} installments` : 'Installments' }}</h1>
      <v-spacer />
      <v-btn v-if="card" color="primary" prepend-icon="mdi-plus" data-testid="add-plan" @click="openCreate">Add plan</v-btn>
    </div>

    <div v-if="notFound" class="text-center text-medium-emphasis pa-8" data-testid="card-not-found">
      <v-icon icon="mdi-credit-card-off-outline" size="48" />
      <p class="my-2">Card not found.</p>
    </div>
    <template v-else>
      <v-alert v-if="store.error && !dialog" type="error" class="mb-4" data-testid="plan-error">{{ store.error }}</v-alert>
      <v-alert v-if="store.processError" type="error" class="mb-4" data-testid="process-error">{{ store.processError }}</v-alert>

      <v-skeleton-loader v-if="store.loading" type="list-item@3" />
      <template v-else-if="store.items.length">
        <v-data-table v-if="mdAndUp" :headers="headers" :items="store.items" density="compact" hide-default-footer :items-per-page="-1" data-testid="plan-list">
          <template #item.linkedCategoryId="{ item }">
            {{ cat(item.linkedCategoryId).name }}
            <v-chip v-if="!cat(item.linkedCategoryId).active" size="x-small" class="ml-1" :data-testid="`inactive-${item.id}`">Inactive</v-chip>
          </template>
          <template #item.monthlyAmount="{ item }">{{ formatCents(item.monthlyAmount) }}</template>
          <template #item.totalAmount="{ item }">{{ formatCents(item.totalAmount) }}</template>
          <template #item.actions="{ item }">
            <v-btn icon="mdi-pencil" variant="text" size="small" :aria-label="`Edit ${item.description}`" :data-testid="`edit-${item.id}`" @click="openEdit(item)" />
            <v-btn icon="mdi-delete" variant="text" size="small" :aria-label="`Delete ${item.description}`" :data-testid="`delete-${item.id}`" @click="deletingId = item.id" />
          </template>
        </v-data-table>
        <v-list v-else data-testid="plan-list">
          <v-list-item
            v-for="p in store.items" :key="p.id" :title="p.description" prepend-icon="mdi-calendar-clock" :data-testid="`plan-${p.id}`"
            :subtitle="`${cat(p.linkedCategoryId).name}${cat(p.linkedCategoryId).active ? '' : ' (Inactive)'} · ${formatCents(p.monthlyAmount)} · ${p.remainingMonths} left · ${formatCents(p.totalAmount)}`"
          >
            <template #append>
              <v-btn icon="mdi-pencil" variant="text" :aria-label="`Edit ${p.description}`" :data-testid="`edit-${p.id}`" @click="openEdit(p)" />
              <v-btn icon="mdi-delete" variant="text" :aria-label="`Delete ${p.description}`" :data-testid="`delete-${p.id}`" @click="deletingId = p.id" />
            </template>
          </v-list-item>
        </v-list>
      </template>
      <div v-else-if="!store.error" class="text-center text-medium-emphasis pa-8" data-testid="empty-state">
        <v-icon icon="mdi-calendar-clock-outline" size="48" />
        <p class="my-2">No installment plans yet.</p>
        <v-btn variant="tonal" data-testid="add-plan-empty" @click="openCreate">Add plan</v-btn>
      </div>
    </template>

    <v-dialog v-model="dialog" max-width="480">
      <v-card :title="editing ? 'Edit plan' : 'New plan'">
        <v-card-text>
          <v-alert v-if="store.error" type="error" density="compact" class="mb-3" data-testid="form-error">{{ store.error }}</v-alert>
          <v-text-field v-model="form.description" label="Description" autofocus :error-messages="store.fieldErrors.description" data-testid="plan-description" />
          <v-text-field v-model="form.totalAmount" label="Total amount" inputmode="decimal" prefix="$" :disabled="locked" :error-messages="store.fieldErrors.totalAmount" data-testid="plan-total" />
          <v-text-field v-model="form.totalMonths" label="Months" inputmode="numeric" :disabled="locked" :error-messages="store.fieldErrors.totalMonths" data-testid="plan-months" />
          <CategorySelector v-model="form.linkedCategoryId" installment-only />
          <div v-if="!categories.active.some((c) => c.isInstallment)" class="text-medium-emphasis text-caption" data-testid="plan-no-installment-category">
            No installment categories yet. Flag one in <router-link to="/categories">Categories</router-link>.
          </div>
          <div v-if="store.fieldErrors.linkedCategoryId" class="text-error text-caption" data-testid="plan-category-error">{{ store.fieldErrors.linkedCategoryId }}</div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" data-testid="save-plan" @click="save">Save</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <ConfirmDeleteDialog
      :model-value="!!deletingId" title="Delete plan?" text="The plan will be archived and no longer counted in future months."
      @update:model-value="deletingId = null" @confirm="confirmDelete"
    />
  </v-container>
</template>
