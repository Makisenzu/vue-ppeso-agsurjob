<script setup lang="ts">
import { Network } from '@lucide/vue'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import LandingOrgChartCard from '@/components/landing/LandingOrgChartCard.vue'
import { useLandingOrgStructure } from '@/composables/landing/useLandingOrgStructure'

const { chartTitle, chartDescription, orgChart, isUnavailable, legend, statusStyles } = useLandingOrgStructure()
</script>

<template>
  <!-- About → Organizational Structure: the Provincial PESO chart, managed by PESO in Site Contents → Organizational chart -->
  <section aria-labelledby="peso-org-chart-title" class="bg-background">
    <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
      <div class="flex flex-col gap-10">
        <div class="flex flex-col gap-3 lg:items-center lg:text-center">
          <h1
            id="peso-org-chart-title"
            class="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-[0.15em] text-foreground uppercase sm:text-3xl lg:tracking-[0.2em]"
          >
            {{ chartTitle }}
          </h1>
          <p class="max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{{ chartDescription }}</p>

          <!-- Employment status legend: a swatch of each card border color -->
          <ul class="flex flex-wrap gap-x-5 gap-y-2 pt-2 lg:justify-center" aria-label="Legend">
            <li v-for="item in legend" :key="item.label" class="flex items-center gap-2 text-sm text-muted-foreground">
              <span class="h-3.5 w-6 shrink-0 rounded-sm border-2 bg-card" :class="item.border" aria-hidden="true" />
              {{ item.label }}
            </li>
          </ul>
        </div>

        <!-- Same footprint as the chart's top, so the page doesn't jump much when it arrives -->
        <div v-if="!orgChart && !isUnavailable" class="flex flex-col items-center gap-6" aria-busy="true">
          <Skeleton v-for="i in 2" :key="i" class="h-18 w-full max-w-sm rounded-lg" />
          <div class="grid w-full gap-6 lg:grid-cols-3">
            <Skeleton v-for="i in 3" :key="i" class="h-64 w-full rounded-lg" />
          </div>
        </div>

        <!-- Nested lists keep the hierarchy readable without the drawing. Lines are borders and pseudo-elements:
             phones get a left rail with a tick per division, desktop a classic top-down tree -->
        <ul v-else-if="orgChart" class="flex flex-col lg:items-center" aria-label="Provincial PESO organizational chart">
          <li class="flex flex-col lg:w-full lg:items-center">
            <!-- Top of the chart (Governor over the PESO Manager), joined by short stems; the office head is tinted -->
            <template v-for="(person, index) in orgChart.top" :key="person.id">
              <span v-if="index > 0" class="ml-8 h-6 w-px bg-org-line lg:ml-0" aria-hidden="true" />
              <LandingOrgChartCard
                :person="person"
                :status-style="statusStyles[person.status]"
                :highlight="person.isHead"
                class="max-w-sm"
              />
            </template>

            <!-- Desktop: stem from the top down to the divisions' crossbar -->
            <span v-if="orgChart.top.length && orgChart.units.length" class="hidden h-8 w-px bg-org-line lg:block" aria-hidden="true" />

            <ul
              v-if="orgChart.units.length"
              class="ml-4 flex flex-col gap-10 border-l border-org-line pt-6 pl-6 lg:ml-0 lg:grid lg:w-full lg:grid-cols-3 lg:gap-0 lg:border-l-0 lg:pt-0 lg:pl-0"
              aria-label="Divisions"
            >
              <li
                v-for="unit in orgChart.units"
                :key="unit.id"
                class="relative flex flex-col gap-3 before:absolute before:top-4 before:-left-6 before:h-px before:w-6 before:bg-org-line lg:px-3 lg:pt-8 lg:before:top-0 lg:before:left-1/2 lg:before:h-8 lg:before:w-px lg:after:absolute lg:after:top-0 lg:after:right-0 lg:after:left-0 lg:after:h-px lg:after:bg-org-line lg:first:after:left-1/2 lg:last:after:right-1/2"
              >
                <!-- Division name over its column -->
                <div class="flex flex-col gap-0.5 lg:min-h-16 lg:items-center lg:text-center">
                  <p v-if="unit.abbreviation" class="text-sm font-semibold text-primary">{{ unit.abbreviation }}</p>
                  <h3 class="text-base font-semibold text-pretty text-foreground">{{ unit.name }}</h3>
                </div>

                <!-- Head's card, then the staff's cards on a rail with a tick per card -->
                <LandingOrgChartCard v-if="unit.head" :person="unit.head" :status-style="statusStyles[unit.head.status]" />
                <ul
                  v-if="unit.members.length"
                  class="flex flex-col gap-3"
                  :class="unit.head ? 'ml-6 border-l border-org-line pl-4' : ''"
                  :aria-label="`${unit.abbreviation ?? unit.name} staff`"
                >
                  <li
                    v-for="person in unit.members"
                    :key="person.id"
                    class="relative"
                    :class="unit.head ? 'before:absolute before:top-1/2 before:-left-4 before:h-px before:w-4 before:bg-org-line' : ''"
                  >
                    <LandingOrgChartCard :person="person" :status-style="statusStyles[person.status]" />
                  </li>
                </ul>
              </li>
            </ul>
          </li>
        </ul>
      </div>
      <!-- Shown when the chart could not be loaded -->
      <Empty v-if="isUnavailable" class="mt-10 border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Network />
          </EmptyMedia>
          <EmptyTitle>Organizational chart unavailable</EmptyTitle>
          <EmptyDescription>Please try again later.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  </section>
</template>