<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useCreditCardsStore } from '@/stores/creditCards'
import { formatCents } from '@/domain/money'
import type { CreditCardRawInput } from '@/domain/creditCard'

const store = useCreditCardsStore()
const router = useRouter()
const openCharges = (id: string) => router.push({ name: 'card-charges', params: { cardId: id } })
const { smAndDown } = useDisplay()
const dialog = ref(false)
const editingId = ref<string | null>(null)
const deletingId = ref<string | null>(null)
const blank = (): CreditCardRawInput => ({ name: '', bank: '', last4: '', closingDay: '', dueDay: '', creditLimit: '' })
const form = reactive<CreditCardRawInput>(blank())

const headers = [
  { title: 'Name', key: 'name' },
  { title: 'Bank', key: 'bank' },
  { title: 'Card', key: 'last4' },
  { title: 'Closing day', key: 'closingDay' },
  { title: 'Due day', key: 'dueDay' },
  { title: 'Limit', key: 'creditLimit', align: 'end' as const },
  { title: '', key: 'actions', sortable: false, align: 'end' as const },
]

function openCreate() {
  editingId.value = null
  Object.assign(form, blank())
  store.error = null
  store.fieldErrors = {}
  dialog.value = true
}

function openEdit(id: string) {
  const c = store.resolve(id)
  editingId.value = id
  Object.assign(form, {
    name: c.name, bank: c.bank, last4: c.last4, closingDay: String(c.closingDay),
    dueDay: String(c.dueDay), creditLimit: formatCents(c.creditLimit, false),
  })
  store.error = null
  store.fieldErrors = {}
  dialog.value = true
}

function save() {
  const id = editingId.value
  if (!store.validate(form)) return
  dialog.value = false
  return id ? store.update(id, { ...form }) : store.create({ ...form })
}

function confirmDelete() {
  const id = deletingId.value
  deletingId.value = null
  if (id) return store.archive(id)
}

const limit = (cents: number) => formatCents(cents)
</script>

<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <h1 class="text-h5">Cards</h1>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" data-testid="add-card" @click="openCreate">Add card</v-btn>
    </div>

    <v-alert v-if="store.error && !dialog" type="error" class="mb-4" data-testid="card-error">{{ store.error }}</v-alert>

    <v-skeleton-loader v-if="store.loading" type="list-item@3" />
    <template v-else-if="store.active.length">
      <v-list v-if="smAndDown" data-testid="card-list">
        <v-list-item
          v-for="c in store.active" :key="c.id" :title="c.name" prepend-icon="mdi-credit-card" :data-testid="`card-${c.id}`"
          :subtitle="`${c.bank} •••• ${c.last4} · closes ${c.closingDay} · due ${c.dueDay} · ${limit(c.creditLimit)}`"
        >
          <template #append>
            <v-btn icon="mdi-receipt-text" variant="text" :aria-label="`Charges ${c.name}`" :data-testid="`charges-${c.id}`" @click="openCharges(c.id)" />
            <v-btn icon="mdi-pencil" variant="text" :aria-label="`Edit ${c.name}`" :data-testid="`edit-${c.id}`" @click="openEdit(c.id)" />
            <v-btn icon="mdi-delete" variant="text" :aria-label="`Delete ${c.name}`" :data-testid="`delete-${c.id}`" @click="deletingId = c.id" />
          </template>
        </v-list-item>
      </v-list>
      <v-data-table v-else :headers="headers" :items="store.active" density="compact" hide-default-footer data-testid="card-list">
        <template #item.last4="{ item }">•••• {{ item.last4 }}</template>
        <template #item.creditLimit="{ item }">{{ limit(item.creditLimit) }}</template>
        <template #item.actions="{ item }">
          <v-btn icon="mdi-receipt-text" variant="text" size="small" :aria-label="`Charges ${item.name}`" :data-testid="`charges-${item.id}`" @click="openCharges(item.id)" />
          <v-btn icon="mdi-pencil" variant="text" size="small" :aria-label="`Edit ${item.name}`" :data-testid="`edit-${item.id}`" @click="openEdit(item.id)" />
          <v-btn icon="mdi-delete" variant="text" size="small" :aria-label="`Delete ${item.name}`" :data-testid="`delete-${item.id}`" @click="deletingId = item.id" />
        </template>
      </v-data-table>
    </template>
    <div v-else-if="!store.error" class="text-center text-medium-emphasis pa-8" data-testid="empty-state">
      <v-icon icon="mdi-credit-card-outline" size="48" />
      <p class="my-2">No cards yet.</p>
    </div>

    <v-dialog v-model="dialog" max-width="480">
      <v-card :title="editingId ? 'Edit card' : 'New card'">
        <v-card-text>
          <v-alert v-if="store.error" type="error" density="compact" class="mb-3" data-testid="form-error">{{ store.error }}</v-alert>
          <v-text-field v-model="form.name" label="Name" autofocus :error-messages="store.fieldErrors.name" data-testid="card-name" />
          <v-text-field v-model="form.bank" label="Bank" :error-messages="store.fieldErrors.bank" data-testid="card-bank" />
          <v-text-field v-model="form.last4" label="Last 4 digits" inputmode="numeric" maxlength="4" :error-messages="store.fieldErrors.last4" data-testid="card-last4" />
          <v-row dense>
            <v-col cols="6">
              <v-text-field v-model="form.closingDay" label="Closing day" inputmode="numeric" :error-messages="store.fieldErrors.closingDay" data-testid="card-closing" />
            </v-col>
            <v-col cols="6">
              <v-text-field v-model="form.dueDay" label="Due day" inputmode="numeric" :error-messages="store.fieldErrors.dueDay" data-testid="card-due" />
            </v-col>
          </v-row>
          <v-text-field v-model="form.creditLimit" label="Credit limit" inputmode="decimal" prefix="$" :error-messages="store.fieldErrors.creditLimit" data-testid="card-limit" @keyup.enter="save" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" data-testid="save-card" @click="save">Save</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog :model-value="!!deletingId" max-width="400" @update:model-value="deletingId = null">
      <v-card title="Delete card?" text="It will be archived and hidden from selectors; existing expenses keep referencing it.">
        <v-card-actions>
          <v-spacer />
          <v-btn @click="deletingId = null">Cancel</v-btn>
          <v-btn color="error" data-testid="confirm-delete" @click="confirmDelete">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
