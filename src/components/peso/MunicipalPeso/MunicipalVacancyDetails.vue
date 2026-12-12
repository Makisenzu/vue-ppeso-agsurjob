<script setup lang="ts">
import { ArrowLeft, Briefcase } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import JobVacancyDetails from '@/components/JobVacancyDetails.vue'
import MunicipalVacancyCandidates from '@/components/peso/MunicipalPeso/MunicipalVacancyCandidates.vue'
import { useMunicipalVacancyDetails } from '@/composables/peso/municipalPeso/useMunicipalVacancyDetails'

const {
  row,
  vacancy,
  matching,
  summary,
  stats,
  chartData,
  unlinkedSkills,
  coverageLabel,
  coverageClass,
  isLoading,
  errorMessage,
  isNotFound,
} = useMunicipalVacancyDetails()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="{ name: 'municipal-peso-vacancies' }">
        <ArrowLeft class="size-4" />
        Back to Vacancies
      </AppLink>
    </Button>

    <!-- Loading -->
    <div v-if="isLoading && !vacancy" class="space-y-6">
      <Skeleton class="h-72 w-full rounded-xl" />
      <Skeleton class="h-80 w-full rounded-xl" />
    </div>

    <div
      v-else-if="errorMessage"
      class="rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <Empty v-else-if="isNotFound" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Briefcase />
        </EmptyMedia>
        <EmptyTitle>Vacancy not found</EmptyTitle>
        <EmptyDescription>It may have been removed or is no longer listed.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else-if="row && vacancy">
      <!-- ─── The town's supply, skill by skill ─── -->
      <Card>
        <CardHeader class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <CardTitle>Supply from Your Town</CardTitle>
          <Badge variant="outline" :class="['self-start', coverageClass]">{{ coverageLabel }}</Badge>
        </CardHeader>
        <CardContent class="space-y-6">
          <dl class="grid grid-cols-3 gap-4">
            <div v-for="stat in stats" :key="stat.label" class="space-y-1">
              <dt class="text-xs text-muted-foreground">{{ stat.label }}</dt>
              <dd class="text-2xl font-semibold tabular-nums">{{ stat.value }}</dd>
            </div>
          </dl>

          <template v-if="chartData.length > 0">
            <!-- Legend: two series, so identity is never color alone -->
            <div class="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span class="flex items-center gap-1.5">
                <span class="h-2 w-4 rounded-full bg-chart-supply" />
                Supply: jobseekers with the skill
              </span>
              <span class="flex items-center gap-1.5">
                <span class="h-2 w-4 rounded-full bg-chart-gap" />
                Gap: slots left unfilled
              </span>
            </div>

            <!-- One bar per skill: green = jobseekers with it, red = slots they leave unfilled -->
            <ul class="divide-y border-y">
              <li
                v-for="point in chartData"
                :key="point.skill"
                class="space-y-2 py-3"
                :title="`${point.skill}: ${point.supply.toLocaleString()} with the skill · ${point.gap.toLocaleString()} slot${point.gap === 1 ? '' : 's'} unfilled`"
              >
                <div class="flex items-baseline justify-between gap-4 text-sm">
                  <span class="min-w-0 truncate font-medium">{{ point.skill }}</span>
                  <span class="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {{ point.supply.toLocaleString() }} supply<template v-if="point.gap > 0"> · {{ point.gap.toLocaleString() }} gap</template>
                  </span>
                </div>
                <div
                  class="flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
                  role="img"
                  :aria-label="`${point.skill}: supply ${point.supply}, gap ${point.gap}`"
                >
                  <div v-if="point.supplyPercent > 0" class="h-full rounded-full bg-chart-supply" :style="{ width: `${point.supplyPercent}%` }" />
                  <div v-if="point.supplyPercent < 100" class="h-full flex-1 rounded-full bg-chart-gap" />
                </div>
              </li>
            </ul>
          </template>
          <Empty v-else class="h-48 border">
            <EmptyHeader>
              <EmptyTitle>No skills to compare</EmptyTitle>
              <EmptyDescription>This vacancy lists no required skill from the skill list.</EmptyDescription>
            </EmptyHeader>
          </Empty>

          <p v-if="unlinkedSkills.length" class="text-xs text-muted-foreground">
            Not on the skill list, so not counted: {{ unlinkedSkills.join(', ') }}.
          </p>
        </CardContent>
      </Card>

      <!-- ─── The town's jobseekers who fit it ─── -->
      <MunicipalVacancyCandidates :vacancy-id="row.vacancy_id" />

      <!-- ─── Every detail of the vacancy, in one card ─── -->
      <Card>
        <CardHeader class="space-y-2">
          <div class="flex flex-wrap items-center gap-3">
            <CardTitle class="text-2xl font-bold tracking-tight sm:text-3xl">{{ row.position_title }}</CardTitle>
            <Badge variant="outline" :class="row.is_open ? '' : 'text-muted-foreground'">{{ row.is_open ? 'Open' : 'Closed' }}</Badge>
            <Badge v-if="row.is_my_town" variant="outline" class="font-normal">My town</Badge>
          </div>
          <CardDescription class="text-base font-medium">{{ row.employer_name }} · {{ row.place }}</CardDescription>
        </CardHeader>
        <CardContent class="space-y-6">
          <dl class="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            <div v-for="item in summary" :key="item.label" class="min-w-0 space-y-1">
              <dt class="text-xs text-muted-foreground">{{ item.label }}</dt>
              <dd class="text-sm font-medium break-words">{{ item.value }}</dd>
            </div>
          </dl>
          <Separator />
          <JobVacancyDetails :vacancy="{ ...vacancy, vacancy_count: row.slots }" :matching="matching" />
        </CardContent>
      </Card>
    </template>
  </div>
</template>
