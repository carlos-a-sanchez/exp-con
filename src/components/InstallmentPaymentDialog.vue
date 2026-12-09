<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { useInstallmentPaymentsStore } from '@/stores/installmentPayments'
import { useCategoriesStore } from '@/stores/categories'
import { defaultPaymentAmount } from '@/domain/installmentPayment'
import { formatCents } from '@/domain/money'

const open = defineModel<boolean>({ required: true })
const store = useInstallmentPaymentsStore()
const categories = useCategoriesStore()
const { smAndDown } = useDisplay()

const today = () => new Date().toISOString().slice(0, 10)
const form = reactive({ planId: null as string | null, amount: '', date: today(), paymentMethod: null as string | null })
const methods = [{ title: 'Cash', value: 'CASH' }, { title: 'Debit Card', value: 'DEBIT_CARD' }]
const planItems = computed(() => store.plans.map((p) => ({ title: `${p.description} · ${p.cardName}`, value: p.id })))
const status = computed(() => store.eligibility(form.planId))
const blocked = computed(() => {
  if (status.value === 'NO_INSTALLMENT_CATEGORY') return 'Flag a category as an installment category in the Categories screen before paying an installment.'
  const plan = store.plans.find((p) => p.id === form.planId)
  if (status.value === 'CATEGORY_NOT_FLAGGED' && plan) {
    return `Category "${categories.resolve(plan.linkedCategoryId).name}" is not an installment category. Flag it in the Categories screen first.`
  }
  return ''
})

watch(() => form.planId, (id) => {
  const plan = store.plans.find((p) => p.id === id)
  if (plan) form.amount = formatCents(defaultPaymentAmount(plan), false)
})
watch(open, (o) => {
  if (!o) return
  Object.assign(form, { planId: null, amount: '', date: today(), paymentMethod: null })
  store.error = null
  store.fieldErrors = {}
})

async function submit() {
  if (await store.submit({ ...form })) open.value = false
}
</script>

<template>
  <v-dialog v-model="open" max-width="480" :fullscreen="smAndDown">
    <v-card title="Pay installment">
      <v-card-text>
        <v-alert v-if="store.error" type="error" density="compact" class="mb-3" data-testid="pay-error">{{ store.error }}</v-alert>
        <v-alert v-if="!store.plans.length" type="info" density="compact" class="mb-3" data-testid="pay-no-plans">
          You have no active installment plans.
        </v-alert>
        <v-alert v-if="blocked" type="warning" density="compact" class="mb-3" data-testid="pay-blocked">
          {{ blocked }} <router-link to="/categories">Categories</router-link>
        </v-alert>
        <v-select
          v-model="form.planId" :items="planItems" label="Installment plan" :error-messages="store.fieldErrors.planId" data-testid="pay-plan"
        />
        <v-text-field v-model="form.amount" label="Amount" inputmode="decimal" :error-messages="store.fieldErrors.amount" data-testid="pay-amount" />
        <v-text-field v-model="form.date" label="Date (YYYY-MM-DD)" :error-messages="store.fieldErrors.date" data-testid="pay-date" />
        <v-select
          v-model="form.paymentMethod" :items="methods" label="Payment method" :error-messages="store.fieldErrors.paymentMethod" data-testid="pay-method"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="open = false">Cancel</v-btn>
        <v-btn
          color="primary" :loading="store.submitting" :disabled="!store.plans.length || !!blocked || status === 'NO_INSTALLMENT_CATEGORY'"
          data-testid="pay-submit" @click="submit"
        >Pay</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
