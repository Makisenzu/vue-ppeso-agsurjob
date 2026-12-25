<script setup lang="ts">
import { VisAxis, VisLine, VisScatter, VisXYContainer } from '@unovis/vue'
import {
  ChartContainer,
  ChartCrosshair,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
} from '@/components/ui/chart'
import { Card, CardContent } from '@/components/ui/card'
import SearchSelect from '@/components/SearchSelect.vue'
import { Skeleton } from '@/components/ui/skeleton'
import { useMunicipalBarangayRegistrations } from '@/composables/peso/municipalPeso/useMunicipalBarangayRegistrations'

const {
  filters,
  yearOptions,
  monthOptions,
  statusOptions,
  shownSeries,
  showsAllStatuses,
  isEmpty,
  points,
  isLoading,
  hasLoaded,
  loadError,
  totals,
  yDomain,
  xDomain,
  tickValues,
  minWidth,
  chartConfig,
  lineColors,
  x,
  y,
  formatTick,
  load,
} = useMunicipalBarangayRegistrations()

const swatch = { employed: 'bg-chart-report-a', unemployed: 'bg-chart-report-b' } as const

/** The dashboard's Refresh button reloads the graph too */
defineExpose({ load })
</script>

<template>
  <Skeleton v-if="isLoading && !hasLoaded" class="h-108 w-full rounded-xl" />
  <Card v-else>
    <CardContent class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p class="text-sm font-semibold">Jobseekers registered per barangay</p>
        <div class="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-[6rem_9rem_9rem]">
          <SearchSelect v-model="filters.year" :options="yearOptions" size="sm" class="w-full" search-placeholder="Search year..." aria-label="Year" />
          <SearchSelect v-model="filters.month" :options="monthOptions" size="sm" class="w-full" search-placeholder="Search month..." aria-label="Month" />
          <div class="col-span-2 sm:col-span-1">
            <SearchSelect v-model="filters.status" :options="statusOptions" size="sm" class="w-full" aria-label="Status" />
          </div>
        </div>
      </div>

      <p v-if="loadError" class="text-sm text-destructive" role="alert">{{ loadError }}</p>
      <p v-else-if="isEmpty" class="text-sm text-muted-foreground">No registrations match these filters.</p>
      <div v-else :class="['flex flex-col gap-3 transition-opacity', isLoading && 'opacity-50']" :aria-busy="isLoading">
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span v-if="showsAllStatuses" class="flex items-center gap-1.5">
            Total <span class="font-semibold tabular-nums text-foreground">{{ totals.registered.toLocaleString() }}</span>
          </span>
          <span v-for="series in shownSeries" :key="series.key" class="flex items-center gap-1.5">
            <span :class="['h-0.5 w-4 shrink-0 rounded-full', swatch[series.key]]" />
            {{ series.label }}
            <span class="font-semibold tabular-nums text-foreground">{{ totals[series.key].toLocaleString() }}</span>
          </span>
        </div>
        <div class="overflow-x-auto" aria-hidden="true">
          <!-- Keyed by status: unovis keeps the dots of a line that is taken away -->
          <ChartContainer :key="filters.status" :config="chartConfig" cursor class="aspect-auto h-80 w-full" :style="{ minWidth }">
            <VisXYContainer :data="points" :height="320" :x-domain="xDomain" :y-domain="yDomain">
              <!-- Straight segments: there is nothing between two barangays for a curve to suggest -->
              <VisLine :x="x" :y="y" :color="lineColors" :line-width="2" curve-type="linear" />
              <VisScatter :x="x" :y="y" :color="lineColors" :size="8" />
              <VisAxis type="y" :grid-line="true" :tick-line="false" :domain-line="false" :num-ticks="4" />
              <VisAxis
                type="x"
                :tick-format="formatTick"
                :tick-values="tickValues"
                :tick-text-angle="-45"
                tick-text-align="right"
                tick-text-fit-mode="trim"
                tick-text-trim-type="end"
                :tick-text-width="110"
                :grid-line="false"
                :tick-line="false"
                :domain-line="false"
              />
              <ChartCrosshair
                :template="componentToString(chartConfig, ChartTooltipContent, { labelKey: 'area' })"
                :color="lineColors"
              />
              <ChartTooltip />
            </VisXYContainer>
          </ChartContainer>
        </div>
        <!-- The box is hidden, not the table: a table ignores sr-only's height and would lengthen the page -->
        <div class="sr-only">
          <table>
            <caption>Jobseekers registered per barangay</caption>
            <thead>
              <tr>
                <th scope="col">Barangay</th>
                <th v-for="series in shownSeries" :key="series.key" scope="col">{{ series.label }}</th>
                <th v-if="showsAllStatuses" scope="col">Registered</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="point in points" :key="point.area">
                <th scope="row">{{ point.area }}</th>
                <td v-for="series in shownSeries" :key="series.key">{{ point[series.key].toLocaleString() }}</td>
                <td v-if="showsAllStatuses">{{ point.registeredText }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </CardContent>
  </Card>
</template>
