<script setup lang="ts">
import { ArrowLeft, Briefcase } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import JobVacancyDetails from '@/components/JobVacancyDetails.vue'
import { useJobFairVacancyDetails } from '@/composables/peso/provincialPeso/useJobFairVacancyDetails'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const { jobFairId, participant, participantId, vacancy, matching, statusClass, isLoading, errorMessage, isNotFound } =
  useJobFairVacancyDetails()

// Links stay inside the signed-in PESO's own section (provincial / municipal)
const { pesoRoute } = usePesoScope()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2 max-w-full" as-child>
      <AppLink :to="{ name: pesoRoute('provincial-peso-job-fair-participant-vacancies'), params: { jobFairId, participantId } }">
        <ArrowLeft class="size-4" />
        <span class="truncate">Back to {{ participant?.business_name ?? 'Vacancies' }}</span>
      </AppLink>
    </Button>

    <!-- Loading -->
    <div v-if="isLoading && !vacancy" class="space-y-6">
      <div class="space-y-2">
        <Skeleton class="h-8 w-1/2" />
        <Skeleton class="h-4 w-1/3" />
      </div>
      <Skeleton class="h-40 w-full" />
    </div>

    <!-- Error Banner -->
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
        <EmptyDescription>It may have been removed.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else-if="vacancy">
      <!-- Page header, no card -->
      <header class="space-y-2">
        <div class="flex flex-wrap items-center gap-3">
          <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ vacancy.position_title }}</h1>
          <Badge v-if="vacancy.status" variant="outline" :class="['capitalize', statusClass]">{{ vacancy.status }}</Badge>
        </div>
        <p class="text-base font-medium text-muted-foreground">{{ vacancy.nature_of_work }}</p>
      </header>

      <Separator />

      <JobVacancyDetails :vacancy="vacancy" :matching="matching" />
    </template>
  </div>
</template>
