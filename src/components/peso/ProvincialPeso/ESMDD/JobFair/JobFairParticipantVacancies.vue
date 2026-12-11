<script setup lang="ts">
import { FlexRender } from '@tanstack/vue-table'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { ArrowLeft, Briefcase, Loader2, Plus, RefreshCw } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import SearchSelect from '@/components/SearchSelect.vue'
import { useParticipantVacancies } from '@/composables/peso/provincialPeso/useParticipantVacancies'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const {
  table,
  jobFair,
  jobFairId,
  participant,
  participantAddress,
  participantStatusClass,
  vacancies,
  totalOpenings,
  isLoading,
  errorMessage,
  natureOfWorkOptions,
  isDeleting,
  vacancyToDelete,
  isDeleteDialogOpen,
  refreshVacancies,
  openAddVacancy,
  confirmDelete,
  getRowSwipeActions,
  getRowCard,
  canManageJobFair,
} = useParticipantVacancies()

// Links stay inside the signed-in PESO's own section (provincial / municipal)
const { pesoRoute } = usePesoScope()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="{ name: pesoRoute('provincial-peso-job-fair-participants'), params: { jobFairId } }">
        <ArrowLeft class="size-4" />
        Back to {{ jobFair?.title ?? 'Employers' }}
      </AppLink>
    </Button>

    <!-- Participant Overview: page header, no card -->
    <div v-if="isLoading && !participant" class="space-y-6">
      <div class="space-y-2">
        <Skeleton class="h-8 w-2/3" />
        <Skeleton class="h-4 w-1/2" />
      </div>
      <div class="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Skeleton v-for="i in 4" :key="i" class="h-10" />
      </div>
    </div>

    <header v-else-if="participant" class="space-y-6">
      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-3">
          <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ participant.business_name }}</h1>
          <Badge v-if="participant.status" variant="outline" :class="participantStatusClass">
            {{ participant.status }}
          </Badge>
        </div>
        <p class="text-base font-medium text-muted-foreground">
          {{ [participant.trade_name, participant.industry_line].filter(Boolean).join(' · ') || 'Job fair employer' }}
          <template v-if="jobFair"> · {{ jobFair.title }}</template>
        </p>
      </div>

      <!-- Headline numbers -->
      <dl class="grid grid-cols-2 gap-x-8 gap-y-5 border-t pt-6 sm:grid-cols-4">
        <div class="space-y-1">
          <dt class="text-xs text-muted-foreground">Positions</dt>
          <dd class="text-2xl font-semibold tabular-nums">{{ vacancies.length }}</dd>
        </div>
        <div class="space-y-1">
          <dt class="text-xs text-muted-foreground">Openings</dt>
          <dd class="text-2xl font-semibold tabular-nums">{{ totalOpenings }}</dd>
        </div>
      </dl>

      <!-- Details -->
      <dl class="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="space-y-1">
          <dt class="text-xs text-muted-foreground">Category</dt>
          <dd class="text-sm font-medium">{{ participant.employer_category }}</dd>
          <dd v-if="participant.public_employer_type ?? participant.private_employer_type" class="text-xs text-muted-foreground">
            {{ participant.public_employer_type ?? participant.private_employer_type }}
          </dd>
        </div>
        <div class="space-y-1">
          <dt class="text-xs text-muted-foreground">Contact Person</dt>
          <dd class="text-sm font-medium">{{ participant.contact_person_name || '—' }}</dd>
          <dd v-if="participant.contact_person_position" class="text-xs text-muted-foreground">
            {{ participant.contact_person_position }}
          </dd>
        </div>
        <div class="min-w-0 space-y-1">
          <dt class="text-xs text-muted-foreground">Contact</dt>
          <dd class="text-sm font-medium">{{ participant.mobile_number || participant.telephone_number || '—' }}</dd>
          <dd v-if="participant.email_address" class="truncate text-xs text-muted-foreground">{{ participant.email_address }}</dd>
        </div>
        <div class="min-w-0 space-y-1">
          <dt class="text-xs text-muted-foreground">
            {{ participant.is_main_office === false ? 'Branch Office' : 'Main Office' }}
          </dt>
          <dd class="text-sm font-medium">{{ participantAddress }}</dd>
        </div>
      </dl>
    </header>

    <!-- Error Banner -->
    <div
      v-if="errorMessage"
      class="rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <template v-if="participant">
      <Separator />

      <!-- Section Header -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 class="text-lg font-semibold tracking-tight">Vacancies</h2>
        <div class="flex gap-2">
          <Button variant="outline" :disabled="isLoading" @click="refreshVacancies">
            <RefreshCw class="size-4" :class="{ 'animate-spin': isLoading }" />
            <span class="hidden sm:inline">Refresh</span>
          </Button>
          <Button v-if="canManageJobFair" @click="openAddVacancy">
            <Plus class="size-4" />
            Add Vacancy
          </Button>
        </div>
      </div>

      <!-- Empty State -->
      <Empty v-if="!isLoading && vacancies.length === 0" class="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Briefcase />
          </EmptyMedia>
          <EmptyTitle>No vacancies yet</EmptyTitle>
          <EmptyDescription>This participant has not posted any vacancies for this job fair.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button v-if="canManageJobFair" @click="openAddVacancy">
            <Plus class="size-4" />
            Add Vacancy
          </Button>
        </EmptyContent>
      </Empty>

      <template v-else>
        <!-- Toolbar -->
        <div class="flex w-full flex-col gap-2 sm:flex-row">
          <Input
            class="w-full sm:max-w-xs"
            placeholder="Search positions..."
            :model-value="(table.getColumn('position_title')?.getFilterValue() as string) ?? ''"
            @update:model-value="table.getColumn('position_title')?.setFilterValue($event)"
          />
          <SearchSelect
            :model-value="(table.getColumn('nature_of_work')?.getFilterValue() as string) ?? 'all'"
            @update:model-value="(val) => table.getColumn('nature_of_work')?.setFilterValue(val === 'all' ? undefined : val)"
            :options="[{ value: 'all', label: 'All Types of Work' }, ...natureOfWorkOptions]"
            placeholder="Nature of work"
            class="w-full sm:w-56"
          />
        </div>

        <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
        <SwipeCardList
          class="md:hidden"
          :items="table.getRowModel().rows"
          :item-key="(row) => row.id"
          :card="(row) => getRowCard(row.original)"
          :actions="(row) => getRowSwipeActions(row.original)"
          :loading="isLoading && vacancies.length === 0"
        >
          <template #empty>
            <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">No vacancies match the current filters.</p>
          </template>
        </SwipeCardList>

        <!-- Desktop: table -->
        <div class="hidden overflow-x-auto rounded-md border md:block">
          <Table>
            <TableHeader>
              <TableRow v-for="headerGroup in table.getHeaderGroups()" :key="headerGroup.id">
                <TableHead v-for="header in headerGroup.headers" :key="header.id">
                  <FlexRender
                    v-if="!header.isPlaceholder"
                    :render="header.column.columnDef.header"
                    :props="header.getContext()"
                  />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && vacancies.length === 0">
                <TableRow v-for="i in 5" :key="i">
                  <TableCell v-for="col in table.getVisibleLeafColumns().length" :key="col">
                    <Skeleton class="h-4 w-full" />
                  </TableCell>
                </TableRow>
              </template>

              <template v-else-if="table.getRowModel().rows.length">
                <TableRow v-for="row in table.getRowModel().rows" :key="row.id">
                  <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id">
                    <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
                  </TableCell>
                </TableRow>
              </template>

              <TableRow v-else>
                <TableCell :colspan="table.getVisibleLeafColumns().length" class="h-24 text-center text-muted-foreground">
                  No vacancies match the current filters.
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <!-- Pagination -->
        <div class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
            {{ table.getFilteredRowModel().rows.length }} vacancy(ies)
          </p>
          <div class="flex justify-center gap-2 sm:justify-end">
            <Button variant="outline" size="sm" :disabled="!table.getCanPreviousPage()" @click="table.previousPage()">
              Previous
            </Button>
            <Button variant="outline" size="sm" :disabled="!table.getCanNextPage()" @click="table.nextPage()">
              Next
            </Button>
          </div>
        </div>
      </template>
    </template>

    <!-- Delete Confirmation -->
    <AlertDialog v-model:open="isDeleteDialogOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete vacancy?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong class="font-medium text-foreground">{{ vacancyToDelete?.position_title }}</strong> will be permanently
            removed from this participant's job fair vacancies. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
          <Button variant="destructive" class="cursor-pointer" :disabled="isDeleting" @click="confirmDelete">
            <Loader2 v-if="isDeleting" class="size-4 shrink-0 animate-spin" />
            {{ isDeleting ? 'Deleting...' : 'Delete Vacancy' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
