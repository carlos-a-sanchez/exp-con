<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useCreditCardsStore } from '@/stores/creditCards'
import { useCardStatementsStore } from '@/stores/cardStatements'
import { formatCents, sumCents } from '@/domain/money'

const props = defineProps<{ month: string }>()
const cards = useCreditCardsStore()
const statements = useCardStatementsStore()
const panel = ref<number | undefined>(undefined)

const ids = computed(() => cards.active.map((c) => c.id))
const total = computed(() => sumCents(ids.value.map((id) => statements.balanceOf(id))))

watch([ids, () => props.month], ([cardIds, m]) => statements.load(cardIds, m), { immediate: true })
onBeforeUnmount(() => statements.stop())
</script>

<template>
  <v-expansion-panels v-model="panel">
    <v-expansion-panel>
      <v-expansion-panel-title data-testid="card-balances-toggle">
        <span class="text-h6">Credit cards</span>
        <v-spacer />
        <strong class="mr-2" data-testid="balance-summary">{{ formatCents(total) }}</strong>
      </v-expansion-panel-title>
      <v-expansion-panel-text>
        <v-alert v-if="statements.error" type="error" density="compact" class="mb-2" data-testid="balances-error">{{ statements.error }}</v-alert>
        <div v-if="!cards.active.length" class="text-medium-emphasis" data-testid="balances-empty">
          No credit cards yet. <router-link to="/cards">Add one in Cards</router-link>.
        </div>
        <div v-else data-testid="card-balances">
          <v-list lines="two" density="compact">
            <v-list-item v-for="c in cards.active" :key="c.id" :title="c.name" :subtitle="`${c.bank} •••• ${c.last4}`">
              <template #append>
                <div class="text-end">
                  <strong :data-testid="`balance-${c.id}`">{{ formatCents(statements.balanceOf(c.id)) }}</strong>
                  <div class="text-caption text-medium-emphasis" :data-testid="`installments-${c.id}`">
                    Installments {{ formatCents(statements.installmentsOf(c.id)) }}
                  </div>
                </div>
              </template>
            </v-list-item>
          </v-list>
          <v-divider />
          <div class="d-flex pt-3 px-4">
            <span>Total balance for {{ month }}</span>
            <v-spacer />
            <strong data-testid="balance-total">{{ formatCents(total) }}</strong>
          </div>
        </div>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>
