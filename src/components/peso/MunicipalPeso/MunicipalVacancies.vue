<script setup lang="ts">
import { AlertCircle, Eye, RefreshCw, Search, X } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useMunicipalVacancies } from '@/composables/peso/municipalPeso/useMunicipalVacancies'

const {
  rows,
  pagedRows,
  pageCount,
  canPreviousPage,
  canNextPage,
  previousPage,
  nextPage,
  setPage,
  page,
  visiblePages,
  firstShown,
  lastShown,
  isLoading,
  loadError,
  load,
  filters,
  hasFilters,
  clearFilters,
  summary,
  subtitle,
  sourceOptions,
  statusOptions,
  townOptions,
  supplyOptions,
  sourceLabel,
  sourceDetail,
  supplyText,
  getCard,
  getSwipeActions,
  viewVacancy,
} = useMunicipalVacancies()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Vacancies</h1>
        <p class="text-sm text-muted-foreground">{{ subtitle }}</p>
      </div>
      <Button variant="outline" size="sm" class="cursor-pointer self-start sm:self-auto" :disabled="isLoading" @click="load">
        <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
        Refresh
      </Button>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the vacancies</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <!-- ─── Summary of the rows shown ─── -->
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card class="gap-1 py-4">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Vacancies</p>
          <p class="text-2xl font-semibold tabular-nums">{{ summary.vacancies.toLocaleString() }}</p>
        </CardContent>
      </Card>
      <Card class="gap-1 py-4">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Slots</p>
          <p class="text-2xl font-semibold tabular-nums">{{ summary.slots.toLocaleString() }}</p>
        </CardContent>
      </Card>
      <Card class="gap-1 py-4">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Can supply</p>
          <p class="text-2xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">{{ summary.covered.toLocaleString() }}</p>
        </CardContent>
      </Card>
      <Card class="gap-1 py-4">
        <CardContent class="px-4">
          <p class="text-xs text-muted-foreground">Short or no match</p>
          <p class="text-2xl font-semibold text-amber-700 tabular-nums dark:text-amber-400">{{ summary.short.toLocaleString() }}</p>
        </CardContent>
      </Card>
    </div>

    <!-- Search and filters sit above the table -->
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <div class="relative sm:col-span-2">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="filters.search" placeholder="Search position, company, skill..." class="pr-9 pl-8" aria-label="Search vacancies" />
        <Button
          v-if="filters.search"
          variant="ghost"
          size="icon"
          class="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer"
          aria-label="Clear search"
          @click="filters.search = ''"
        >
          <X class="size-4 shrink-0" />
        </Button>
      </div>
      <SearchSelect v-model="filters.source" :options="sourceOptions" class="w-full" aria-label="Filter by source" />
      <SearchSelect
        v-model="filters.town"
        :options="townOptions"
        search-placeholder="Search town..."
        class="w-full"
        aria-label="Filter by employer town"
      />
      <SearchSelect v-model="filters.status" :options="statusOptions" class="w-full" aria-label="Filter by status" />
      <SearchSelect v-model="filters.supply" :options="supplyOptions" class="w-full" aria-label="Jobseekers counted" />
    </div>

    <Card class="gap-0 py-0">
      <CardContent class="p-0">
        <div class="flex items-center justify-between gap-2 border-b px-4 py-3 text-sm">
          <span class="text-muted-foreground">
            {{ rows.length.toLocaleString() }} vacanc{{ rows.length === 1 ? 'y' : 'ies' }}
          </span>
          <Button v-if="hasFilters" variant="ghost" size="sm" class="h-7 cursor-pointer text-muted-foreground" @click="clearFilters">Clear filters</Button>
        </div>

        <!-- ─── Mobile: cards ─── -->
        <SwipeCardList
          class="p-3 md:hidden"
          :items="pagedRows"
          :item-key="(row) => row.row_id"
          :card="getCard"
          :actions="getSwipeActions"
          :loading="isLoading"
          primary-tone="primary"
          hint="Swipe left on a vacancy to view it."
        >
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">
              {{ hasFilters ? 'No vacancies match the filters.' : 'No vacancies yet.' }}
            </p>
          </template>
        </SwipeCardList>

        <!-- ─── Desktop: table ─── -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader class="bg-muted/40">
              <TableRow>
                <TableHead class="text-left">Position</TableHead>
                <TableHead class="text-center">Source</TableHead>
                <TableHead class="text-center">Slots</TableHead>
                <TableHead class="text-center">Supply</TableHead>
                <TableHead class="text-center">Partly Skilled</TableHead>
                <TableHead class="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && rows.length === 0">
                <TableRow v-for="i in 5" :key="i">
                  <TableCell colspan="6"><Skeleton class="h-8 w-full" /></TableCell>
                </TableRow>
              </template>

              <TableRow v-else-if="rows.length === 0">
                <TableCell colspan="6" class="h-32 text-center text-sm text-muted-foreground">
                  {{ hasFilters ? 'No vacancies match the filters.' : 'No vacancies yet.' }}
                </TableCell>
              </TableRow>

              <template v-else>
                <TableRow v-for="row in pagedRows" :key="row.row_id" class="align-top">
                  <TableCell class="max-w-72 py-3 text-left">
                    <div class="grid gap-0.5">
                      <span class="truncate font-medium">{{ row.position_title }}</span>
                      <Badge v-if="row.is_my_town" variant="outline" class="w-fit text-xs font-normal">My town</Badge>
                    </div>
                  </TableCell>
                  <TableCell class="max-w-56 py-3 text-center">
                    <div class="grid justify-items-center gap-1">
                      <Badge variant="outline">{{ sourceLabel(row) }}</Badge>
                      <span class="truncate text-xs text-muted-foreground">{{ sourceDetail(row) }}</span>
                      <span v-if="!row.is_open" class="text-xs text-muted-foreground">Closed</span>
                    </div>
                  </TableCell>
                  <TableCell class="py-3 text-center text-sm tabular-nums">{{ row.slots.toLocaleString() }}</TableCell>
                  <TableCell class="py-3 text-center text-sm tabular-nums">{{ supplyText(row) }}</TableCell>
                  <TableCell class="py-3 text-center text-sm tabular-nums">{{ row.partial === null ? '—' : row.partial.toLocaleString() }}</TableCell>
                  <TableCell class="py-3 text-center">
                    <Button variant="outline" size="sm" class="h-8 cursor-pointer" @click="viewVacancy(row)">
                      <Eye class="size-4 shrink-0" />
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              </template>
            </TableBody>
          </Table>
        </div>

        <!-- Pages of 10 (same as the Applicant Registry) -->
        <div class="flex flex-col items-center justify-between gap-3 border-t p-4 text-xs text-muted-foreground sm:flex-row">
          <div>
            Showing <span class="font-medium text-foreground">{{ firstShown }}</span>
            to <span class="font-medium text-foreground">{{ lastShown }}</span>
            of <span class="font-medium text-foreground">{{ rows.length.toLocaleString() }}</span> vacancies
          </div>

          <div class="flex items-center gap-2">
            <Button variant="outline" size="sm" class="h-8 cursor-pointer px-2.5 text-xs" :disabled="!canPreviousPage" @click="previousPage">
              Previous
            </Button>
            <div class="flex items-center gap-1">
              <Button
                v-for="p in visiblePages"
                :key="p"
                size="sm"
                :variant="page === p ? 'default' : 'outline'"
                class="h-8 w-8 cursor-pointer p-0 text-xs"
                @click="setPage(p)"
              >
                {{ p }}
              </Button>
              <span v-if="visiblePages[visiblePages.length - 1]! < pageCount" class="px-1 text-xs">... {{ pageCount.toLocaleString() }}</span>
            </div>
            <Button variant="outline" size="sm" class="h-8 cursor-pointer px-2.5 text-xs" :disabled="!canNextPage" @click="nextPage">
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
