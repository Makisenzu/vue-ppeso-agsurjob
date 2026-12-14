<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useReportComparisonChart } from '@/composables/peso/useReportComparisonChart'
import type { ReportAnalysis } from '@/types/peso/reports'

const props = defineProps<{ analysis: ReportAnalysis }>()

const { rows, ticks } = useReportComparisonChart(() => props.analysis)

// Series colors (--chart-report-a / -b, blue and orange): checked for color-blind separation in both modes
const swatch = { a: 'bg-chart-report-a', b: 'bg-chart-report-b' } as const
</script>

<template>
  <!-- overflow-visible: the hover card of a bar may reach past the card edge -->
  <Card class="gap-0 overflow-visible py-0">
    <CardHeader class="border-b p-4">
      <CardTitle>Analysis</CardTitle>
      <CardDescription>{{ analysis.series[0].label }} vs {{ analysis.series[1].label.toLowerCase() }}.</CardDescription>
    </CardHeader>
    <CardContent class="space-y-6 p-4">
      <!-- Headline numbers -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div v-for="(item, index) in analysis.highlights" :key="item.label" class="rounded-lg border p-3">
          <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span v-if="index > 0" class="size-2.5 shrink-0 rounded-[2px]" :class="swatch[analysis.series[index - 1]!.key]" />
            {{ item.label }}
          </div>
          <p class="mt-1 text-2xl font-semibold tabular-nums text-foreground">{{ item.value }}</p>
          <p class="text-xs text-muted-foreground tabular-nums">{{ item.detail }}</p>
        </div>
      </div>

      <ul class="list-disc space-y-1 pl-5 text-sm text-foreground">
        <li v-for="finding in analysis.findings" :key="finding">{{ finding }}</li>
      </ul>

      <!-- Horizontal grouped bars, one group per area; the exact numbers are in the table below -->
      <figure class="space-y-3">
        <figcaption class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-sm font-medium text-foreground">Applicants per {{ analysis.areaLabel.toLowerCase() }}</span>
          <span class="flex gap-4 text-xs text-muted-foreground">
            <span v-for="series in analysis.series" :key="series.key" class="flex items-center gap-1.5">
              <span class="size-2.5 shrink-0 rounded-[2px]" :class="swatch[series.key]" />
              {{ series.label }}
            </span>
          </span>
        </figcaption>

        <div class="space-y-1">
          <div
            v-for="row in rows"
            :key="row.area"
            tabindex="0"
            :aria-label="row.ariaLabel"
            class="group relative grid grid-cols-[minmax(0,7rem)_1fr] items-center gap-3 rounded-md px-1 py-1 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,10rem)_1fr]"
          >
            <span class="truncate text-xs text-muted-foreground" :title="row.area">{{ row.area }}</span>
            <div class="relative">
              <!-- Recessive grid at each tick -->
              <span
                v-for="tick in ticks"
                :key="tick.label"
                class="pointer-events-none absolute inset-y-[-4px] w-px bg-border/60"
                :style="{ left: tick.left }"
              />
              <div class="relative flex flex-col gap-0.5">
                <span class="block h-2.5 rounded-r-[4px] bg-chart-report-a" :style="{ width: row.aWidth }" />
                <span class="block h-2.5 rounded-r-[4px] bg-chart-report-b" :style="{ width: row.bWidth }" />
              </div>
            </div>

            <!-- Hover / focus card -->
            <div
              class="pointer-events-none absolute right-1 bottom-full z-10 mb-1 hidden min-w-44 rounded-md border bg-popover p-2 text-xs text-popover-foreground shadow-md group-hover:block group-focus-visible:block"
            >
              <p class="mb-1 font-medium">{{ row.area }}</p>
              <p v-for="item in row.tooltip" :key="item.key" class="flex items-center gap-1.5">
                <span class="size-2 shrink-0 rounded-[2px]" :class="swatch[item.key as 'a' | 'b']" />
                <span class="text-muted-foreground">{{ item.label }}</span>
                <span class="ml-auto font-medium tabular-nums">{{ item.value }} · {{ item.share }}</span>
              </p>
              <p class="mt-1 flex border-t pt-1">
                <span class="text-muted-foreground">Total</span>
                <span class="ml-auto font-medium tabular-nums">{{ row.total }}</span>
              </p>
            </div>
          </div>
        </div>

        <!-- Count axis, aligned with the bars -->
        <div class="grid grid-cols-[minmax(0,7rem)_1fr] gap-3 px-1 sm:grid-cols-[minmax(0,10rem)_1fr]">
          <span />
          <div class="relative h-4">
            <span
              v-for="(tick, index) in ticks"
              :key="tick.label"
              class="absolute text-[10px] text-muted-foreground tabular-nums"
              :class="index === 0 ? '' : index === ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2'"
              :style="{ left: tick.left }"
            >
              {{ tick.label }}
            </span>
          </div>
        </div>
      </figure>
    </CardContent>
  </Card>
</template>
