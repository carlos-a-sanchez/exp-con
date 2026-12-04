<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useDraftsStore } from '@/stores/drafts'

const props = defineProps<{ path: string; compact?: boolean }>()
const store = useDraftsStore()
const url = ref<string | null>(null)
const failed = ref(false)
const open = ref(false)
const scale = ref(1)

async function load() {
  url.value = null
  failed.value = false
  try {
    url.value = await store.imageUrl(props.path)
  } catch {
    failed.value = true
  }
}
onMounted(load)
watch(() => props.path, load)

const zoom = (delta: number) => { scale.value = Math.min(4, Math.max(1, Math.round((scale.value + delta) * 100) / 100)) }
</script>

<template>
  <div>
    <v-skeleton-loader v-if="!url && !failed" type="image" />
    <a v-else-if="failed || !url" :href="url ?? '#'" target="_blank" rel="noopener" data-testid="image-fallback">Receipt image unavailable</a>
    <template v-else>
      <v-btn v-if="compact" block variant="tonal" prepend-icon="mdi-image-search" data-testid="image-thumb" @click="open = true">
        View receipt
      </v-btn>
      <v-card v-else variant="outlined">
        <div class="pa-2 d-flex ga-1">
          <v-btn icon="mdi-magnify-minus" size="small" data-testid="zoom-out" aria-label="Zoom out" @click="zoom(-0.5)" />
          <v-btn icon="mdi-magnify-plus" size="small" data-testid="zoom-in" aria-label="Zoom in" @click="zoom(0.5)" />
          <v-btn icon="mdi-restore" size="small" data-testid="zoom-reset" aria-label="Reset zoom" @click="scale = 1" />
        </div>
        <div class="overflow-auto" style="max-height: 70vh">
          <img :src="url" alt="Receipt" data-testid="receipt-image" :style="{ width: `${scale * 100}%` }" @error="failed = true" />
        </div>
      </v-card>
      <v-dialog v-if="compact" v-model="open" fullscreen>
        <v-card data-testid="image-dialog">
          <v-toolbar density="compact">
            <v-toolbar-title>Receipt</v-toolbar-title>
            <v-btn icon="mdi-magnify-minus" data-testid="zoom-out" aria-label="Zoom out" @click="zoom(-0.5)" />
            <v-btn icon="mdi-magnify-plus" data-testid="zoom-in" aria-label="Zoom in" @click="zoom(0.5)" />
            <v-btn icon="mdi-restore" data-testid="zoom-reset" aria-label="Reset zoom" @click="scale = 1" />
            <v-btn icon="mdi-close" data-testid="image-close" aria-label="Close" @click="open = false" />
          </v-toolbar>
          <div class="overflow-auto" style="height: calc(100% - 48px)">
            <img :src="url" alt="Receipt" data-testid="receipt-image" :style="{ width: `${scale * 100}%` }" @error="failed = true" />
          </div>
        </v-card>
      </v-dialog>
    </template>
  </div>
</template>
