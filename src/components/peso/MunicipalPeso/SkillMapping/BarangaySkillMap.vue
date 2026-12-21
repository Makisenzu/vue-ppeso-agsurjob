<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useBarangaySkillMap,
  type BarangaySkillMapEmit,
  type BarangaySkillMapProps,
} from '@/composables/peso/municipalPeso/useBarangaySkillMap'

const props = defineProps<BarangaySkillMapProps>()
const emit = defineEmits<BarangaySkillMapEmit>()

const { mapboxToken, terrains, showLoading, showLocating, showResetView, approximateNote, resetView } =
  useBarangaySkillMap(props, emit)
</script>

<template>
  <div class="flex h-full min-h-0 w-full flex-col gap-3">
    <div
      ref="mapContainer"
      class="relative min-h-0 w-full flex-1 overflow-hidden rounded-xl border border-border bg-muted/30"
    >
      <div v-if="showLoading" class="absolute inset-0 z-20 flex items-center justify-center bg-background">
        <Skeleton class="absolute inset-0 rounded-none" />
        <span class="relative text-xs text-muted-foreground">Loading map…</span>
      </div>

      <div
        v-if="showLocating"
        class="absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-border bg-background/90 px-3 py-1 text-[11px] text-muted-foreground shadow-sm backdrop-blur-sm"
      >
        Locating barangays…
      </div>

      <Button
        v-if="showResetView"
        variant="outline"
        size="sm"
        class="absolute top-3 left-3 z-10 h-8 cursor-pointer bg-background/90 text-xs shadow-sm backdrop-blur-sm"
        @click="resetView"
      >
        Reset view
      </Button>

      <div
        class="absolute bottom-3 left-3 z-10 w-48 space-y-2 rounded-lg border border-border bg-background/90 p-3 shadow-sm backdrop-blur-sm"
      >
        <p class="text-xs font-semibold text-foreground">Barangay terrain zone</p>
        <div class="flex items-center justify-between">
          <span
            v-for="terrain in terrains"
            :key="terrain.tag"
            class="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"
          >
            <span :class="['size-2 shrink-0 rounded-full', terrain.swatchClass]" />
            {{ terrain.label }}
          </span>
        </div>
        <p v-if="approximateNote" class="text-[11px] leading-snug text-muted-foreground">{{ approximateNote }}</p>
      </div>
    </div>

    <div
      v-if="!mapboxToken"
      class="rounded-lg border border-dashed border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      Mapbox access token is missing. Set VITE_MAPBOX_ACCESS_TOKEN in your .env file.
    </div>
  </div>
</template>
