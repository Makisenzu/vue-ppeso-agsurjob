<script setup lang="ts">
import { FlexRender } from '@tanstack/vue-table'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { ArrowLeft, Building2, Loader2, Plus, RefreshCw } from '@lucide/vue'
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
import { useJobFairParticipants } from '@/composables/peso/provincialPeso/useJobFairParticipants'
import JobFairMapPreview from '@/components/JobFairMapPreview.vue'
import JobFairAttachmentManager from '@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairAttachmentManager.vue'
import JobFairAttendees from '@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairAttendees.vue'
import JobFairHots from '@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairHots.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const {
  table,
  columns,
  jobFair,
  participants,
  isLoading,
  errorMessage,
  isDeleting,
  participantToDelete,
  isDeleteDialogOpen,
  jobFairSchedule,
  jobFairStatusClass,
  hasMapLocation,
  categoryOptions,
  refreshParticipants,
  openAddEmployer,
  confirmDelete,
  getRowSwipeActions,
  getRowCard,
  jobFairStats,
  sectionTabs,
  activeSection,
  canManageJobFair,
  jobFairOwner,
} = useJobFairParticipants()

// Links stay inside the signed-in PESO's own section (provincial / municipal)
const { pesoRoute } = usePesoScope()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="{ name: pesoRoute('provincial-peso-job-fair') }">
        <ArrowLeft class="size-4" />
        Back to Job Fairs
      </AppLink>
    </Button>

    <!-- Job Fair Overview: page header, no card -->
    <div v-if="isLoading && !jobFair" class="space-y-6">
      <div class="space-y-2">
        <Skeleton class="h-8 w-2/3" />
        <Skeleton class="h-4 w-1/2" />
      </div>
      <div class="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Skeleton v-for="i in 4" :key="i" class="h-10" />
      </div>
    </div>

    <template v-else-if="jobFair">
      <header class="grid gap-6" :class="{ 'lg:grid-cols-[minmax(0,1fr)_20rem]': hasMapLocation }">
        <div class="min-w-0 space-y-6">
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-3">
              <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ jobFair.title }}</h1>
              <Badge variant="outline" :class="jobFairStatusClass">{{ jobFair.status }}</Badge>
            </div>
            <!-- Only the office that runs a job fair changes it (migrations 148, 149); others view it -->
            <p v-if="!canManageJobFair" class="text-sm text-muted-foreground">{{ jobFair.municipality ?? 'PPESO' }}</p>
            <p class="text-base font-medium text-muted-foreground">{{ jobFairSchedule }}</p>
            <p v-if="jobFair.description" class="max-w-3xl text-sm text-muted-foreground">{{ jobFair.description }}</p>
            <AppLink
              v-if="jobFair.registration_link"
              :href="jobFair.registration_link"
              target="_blank"
              class="inline-block text-sm font-medium text-primary hover:underline"
            >
              Open registration link
            </AppLink>
          </div>

          <!-- Headline numbers -->
          <dl class="grid grid-cols-2 gap-x-8 gap-y-5 border-t pt-6 sm:grid-cols-4">
            <div v-for="stat in jobFairStats" :key="stat.label" class="space-y-1">
              <dt class="text-xs text-muted-foreground">{{ stat.label }}</dt>
              <dd class="text-2xl font-semibold tabular-nums">{{ stat.value }}</dd>
            </div>
            <!-- With a map, the venue sits above it instead -->
            <div v-if="!hasMapLocation" class="col-span-2 space-y-1 sm:col-span-full">
              <dt class="text-xs text-muted-foreground">Venue</dt>
              <dd class="text-sm font-medium">{{ jobFair.location }}</dd>
            </div>
          </dl>
        </div>

        <div v-if="hasMapLocation" class="flex min-w-0 flex-col gap-2">
          <div class="space-y-1">
            <p class="text-xs text-muted-foreground">Venue</p>
            <p class="text-sm font-medium">{{ jobFair.location }}</p>
          </div>
          <JobFairMapPreview
            class="h-48 lg:h-auto lg:flex-1"
            :latitude="jobFair.latitude as number"
            :longitude="jobFair.longitude as number"
            :label="jobFair.location"
          />
        </div>
      </header>

      <Separator />

      <JobFairAttachmentManager :job-fair-id="jobFair.id" gallery :readonly="!canManageJobFair" />

      <Separator />
    </template>

    <!-- Error Banner -->
    <div
      v-if="errorMessage"
      class="rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <template v-if="jobFair">
      <!-- Section tabs: employers, attendees and hires take turns in one spot -->
      <div class="flex overflow-x-auto">
        <div class="inline-flex items-center gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Job fair sections">
          <Button
            v-for="tab in sectionTabs"
            :key="tab.value"
            size="sm"
            variant="ghost"
            role="tab"
            :aria-selected="activeSection === tab.value"
            :class="['h-8 cursor-pointer px-3', activeSection === tab.value && 'bg-background shadow-xs hover:bg-background']"
            @click="activeSection = tab.value"
          >
            {{ tab.label }}
          </Button>
        </div>
      </div>

      <!-- v-show keeps each section mounted, so switching back keeps its filters and page -->
      <section v-show="activeSection === 'employers'" class="space-y-4" role="tabpanel">
        <!-- Empty State -->
        <Empty v-if="!isLoading && participants.length === 0" class="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>No employers yet</EmptyTitle>
            <EmptyDescription v-if="canManageJobFair">Add the employers joining this job fair to track their vacancies.</EmptyDescription>
            <EmptyDescription v-else>{{ jobFairOwner }} hasn't added any employers to this job fair yet.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button v-if="canManageJobFair" @click="openAddEmployer">
              <Plus class="size-4" />
              Add Employer
            </Button>
          </EmptyContent>
        </Empty>

        <template v-else>
          <!-- Toolbar -->
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Input
                class="w-full sm:max-w-xs"
                placeholder="Search employers..."
                :model-value="(table.getColumn('business_name')?.getFilterValue() as string) ?? ''"
                @update:model-value="table.getColumn('business_name')?.setFilterValue($event)"
              />
              <SearchSelect
                :model-value="(table.getColumn('employer_category')?.getFilterValue() as string) ?? 'all'"
                @update:model-value="(val) => table.getColumn('employer_category')?.setFilterValue(val === 'all' ? undefined : val)"
                :options="[{ value: 'all', label: 'All Categories' }, ...categoryOptions]"
                placeholder="Category"
                class="w-full sm:w-56"
              />
            </div>

            <div class="flex gap-2">
              <Button variant="outline" :disabled="isLoading" @click="refreshParticipants">
                <RefreshCw class="size-4" :class="{ 'animate-spin': isLoading }" />
                <span class="hidden sm:inline">Refresh</span>
              </Button>
              <Button v-if="canManageJobFair" @click="openAddEmployer">
                <Plus class="size-4" />
                Add Employer
              </Button>
            </div>
          </div>

          <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
          <SwipeCardList
            class="md:hidden"
            :items="table.getRowModel().rows"
            :item-key="(row) => row.id"
            :card="(row) => getRowCard(row.original)"
            :actions="(row) => getRowSwipeActions(row.original)"
            :loading="isLoading && participants.length === 0"
          >
            <template #empty>
              <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">No employers match the current filters.</p>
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
                <template v-if="isLoading && participants.length === 0">
                  <TableRow v-for="i in 5" :key="i">
                    <TableCell v-for="col in columns.length" :key="col">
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
                  <TableCell :colspan="columns.length" class="h-24 text-center text-muted-foreground">
                    No employers match the current filters.
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <!-- Pagination -->
          <div class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
              {{ table.getFilteredRowModel().rows.length }} employer(s)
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
      </section>

      <JobFairAttendees v-show="activeSection === 'attendees'" role="tabpanel" />
      <JobFairHots v-show="activeSection === 'hots'" role="tabpanel" />
    </template>

    <!-- Delete Confirmation -->
    <AlertDialog v-model:open="isDeleteDialogOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete employer?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong class="font-medium text-foreground">{{ participantToDelete?.business_name }}</strong> will be
            permanently removed from this job fair.
            <template v-if="(participantToDelete?.job_fair_vacancies?.[0]?.count ?? 0) > 0">
              Its {{ participantToDelete?.job_fair_vacancies?.[0]?.count }} vacancy offer(s) at this job fair will also be removed.
            </template>
            This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
          <Button variant="destructive" class="cursor-pointer" :disabled="isDeleting" @click="confirmDelete">
            <Loader2 v-if="isDeleting" class="size-4 shrink-0 animate-spin" />
            {{ isDeleting ? 'Deleting...' : 'Delete Employer' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
