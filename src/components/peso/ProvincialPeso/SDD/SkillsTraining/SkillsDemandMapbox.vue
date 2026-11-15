<script setup lang="ts">
import 'mapbox-gl/dist/mapbox-gl.css'
import { ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DEMAND_MAP_TONES, useSkillsDemandMapbox } from '@/composables/peso/provincialPeso/useSkillsDemandMapbox'
import type { SkillsDemandMapRow, SkillsDemandMapView } from '@/types/peso/provincialPeso/skillsTraining'

const props = defineProps<{
  rows: SkillsDemandMapRow[]
  selected: string
  view: SkillsDemandMapView
}>()

const emit = defineEmits<{
  (e: 'select', place: string): void
  (e: 'view-item', key: string): void
}>()

const mapContainer = ref<HTMLDivElement | null>(null)

const { mapboxToken, isReady } = useSkillsDemandMapbox({
  mapContainer,
  rows: () => props.rows,
  selected: () => props.selected,
  onSelect: (place) => emit('select', place),
  view: () => props.view,
  onViewItem: (key) => emit('view-item', key),
})
</script>

<template>
  <div class="flex h-full min-h-0 w-full flex-col gap-3">
    <div ref="mapContainer" class="relative min-h-0 w-full flex-1 overflow-hidden rounded-xl border border-border bg-muted/30">
      <div v-if="mapboxToken && !isReady" class="absolute inset-0 z-20 flex items-center justify-center bg-background">
        <Skeleton class="absolute inset-0 rounded-none" />
        <span class="relative text-xs text-muted-foreground">Loading map…</span>
      </div>

      <Button
        v-if="selected"
        variant="outline"
        size="sm"
        class="absolute top-3 left-3 z-10 h-8 cursor-pointer bg-background/90 text-xs shadow-sm backdrop-blur-sm"
        @click="emit('select', '')"
      >
        Reset view
      </Button>

      <!-- Legend: what the marker color and number mean -->
      <div class="absolute bottom-3 left-3 z-10 w-56 space-y-2 rounded-lg border border-border bg-background/90 p-3 shadow-sm backdrop-blur-sm">
        <p class="text-xs font-semibold text-foreground">{{ view === 'courses' ? 'Course' : 'Skills' }} demand by municipality</p>
        <ul class="space-y-1">
          <li v-for="item in DEMAND_MAP_TONES" :key="item.key" class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span :class="['size-2 shrink-0 rounded-full', item.swatchClass]" />
            {{ item.label }}
          </li>
        </ul>
        <p class="text-[11px] leading-snug text-muted-foreground">Number = gap, or <span class="text-success">+</span>spare jobseekers.</p>
      </div>
    </div>

    <div v-if="!mapboxToken" class="rounded-lg border border-dashed border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      Mapbox access token is missing. Set VITE_MAPBOX_ACCESS_TOKEN in your .env file.
    </div>
  </div>
</template>
