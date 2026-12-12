<script setup lang="ts">
import { FlexRender } from '@tanstack/vue-table'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { Loader2, Plus, RefreshCw, Trash2, UserCheck, X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { useJobFairHots } from '@/composables/peso/provincialPeso/useJobFairHots'

const {
  table,
  columns,
  hires,
  isLoading,
  errorMessage,
  isDeleting,
  hiresToDelete,
  isDeleteDialogOpen,
  selectedHires,
  clearSelection,
  requestBulkDelete,
  employerOptions,
  hasVacancies,
  refreshHots,
  openRecordHire,
  confirmDelete,
  getRowSwipeActions,
  getRowCard,
  deleteTargetName,
  canManageJobFair,
  jobFairOwner,
} = useJobFairHots()
</script>

<template>
  <section class="space-y-4">
    <!-- Error Banner -->
    <div
      v-if="errorMessage"
      class="rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <!-- Empty State -->
    <Empty v-if="!isLoading && !errorMessage && hires.length === 0" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UserCheck />
        </EmptyMedia>
        <EmptyTitle>No hires recorded yet</EmptyTitle>
        <EmptyDescription v-if="!canManageJobFair">{{ jobFairOwner }} hasn't recorded any hires yet.</EmptyDescription>
        <EmptyDescription v-else>
          <template v-if="hasVacancies">Record applicants hired on the spot by participating employers.</template>
          <template v-else>Add participants and their vacancies first — every hire fills a vacancy.</template>
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button v-if="canManageJobFair" :disabled="!hasVacancies" @click="openRecordHire">
          <Plus class="size-4" />
          Record Hire
        </Button>
      </EmptyContent>
    </Empty>

    <template v-else>
      <!-- Toolbar -->
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Input
            class="w-full sm:max-w-xs"
            placeholder="Search hired applicants..."
            :model-value="(table.getColumn('applicant')?.getFilterValue() as string) ?? ''"
            @update:model-value="table.getColumn('applicant')?.setFilterValue($event)"
          />
          <SearchSelect
            :model-value="(table.getColumn('employer')?.getFilterValue() as string) ?? 'all'"
            @update:model-value="(val) => table.getColumn('employer')?.setFilterValue(val === 'all' ? undefined : val)"
            :options="[{ value: 'all', label: 'All Employers' }, ...employerOptions]"
            placeholder="Employer"
            class="w-full sm:w-64"
          />
        </div>

        <div class="flex gap-2">
          <Button variant="outline" :disabled="isLoading" @click="refreshHots">
            <RefreshCw class="size-4" :class="{ 'animate-spin': isLoading }" />
            <span class="hidden sm:inline">Refresh</span>
          </Button>
          <Button v-if="canManageJobFair" :disabled="!hasVacancies" @click="openRecordHire">
            <Plus class="size-4" />
            Record Hire
          </Button>
        </div>
      </div>

      <!-- Bulk actions for the selected rows -->
      <div
        v-if="canManageJobFair && selectedHires.length > 0"
        class="flex flex-col gap-2 rounded-md border bg-muted/50 p-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex items-center gap-2 text-sm">
          <span class="font-medium">{{ selectedHires.length }} selected</span>
          <Button variant="ghost" size="sm" :disabled="isDeleting" @click="clearSelection">
            <X class="size-4" />
            Clear
          </Button>
        </div>
        <Button variant="destructive" :disabled="isDeleting" @click="requestBulkDelete">
          <Trash2 class="size-4" />
          Delete
        </Button>
      </div>

      <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
      <SwipeCardList
        class="md:hidden"
        :items="table.getRowModel().rows"
        :item-key="(row) => row.id"
        :card="(row) => getRowCard(row.original)"
        :actions="(row) => getRowSwipeActions(row.original)"
        :loading="isLoading && hires.length === 0"
        :is-selected="(row) => row.getIsSelected()"
        :all-selected="table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')"
        @toggle="(row, value) => row.toggleSelected(value)"
        @toggle-all="(value) => table.toggleAllPageRowsSelected(value)"
      >
        <template #empty>
          <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">No hires match the current filters.</p>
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
            <template v-if="isLoading && hires.length === 0">
              <TableRow v-for="i in 3" :key="i">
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
                No hires match the current filters.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <!-- Pagination -->
      <div class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
          {{ table.getFilteredRowModel().rows.length }} hire(s)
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

    <!-- Delete Confirmation -->
    <AlertDialog v-model:open="isDeleteDialogOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete {{ hiresToDelete.length === 1 ? 'hire record' : `${hiresToDelete.length} hire records` }}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            <template v-if="hiresToDelete.length === 1 && hiresToDelete[0]">
              The record of
              <strong class="font-medium text-foreground">{{ deleteTargetName }}</strong>
              being hired as {{ hiresToDelete[0].job_vacancies?.position_title ?? 'this vacancy' }} will be permanently
              removed, freeing up the slot. This action cannot be undone.
            </template>
            <template v-else>
              These hire records will be permanently removed, freeing up their vacancy slots. This action cannot be
              undone.
            </template>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
          <Button variant="destructive" class="cursor-pointer" :disabled="isDeleting" @click="confirmDelete">
            <Loader2 v-if="isDeleting" class="size-4 shrink-0 animate-spin" />
            {{ isDeleting ? 'Deleting...' : hiresToDelete.length === 1 ? 'Delete Hire' : 'Delete Hires' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>
</template>
