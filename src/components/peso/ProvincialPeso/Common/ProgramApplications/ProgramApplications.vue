<script setup lang="ts">
import { AlertCircle, Eye, RefreshCw, Search } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import SearchSelect from '@/components/SearchSelect.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import TablePagination from '@/components/TablePagination.vue'
import { useProgramApplications } from '@/composables/peso/provincialPeso/useProgramApplications'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'

const {
  rows,
  total,
  page,
  pageSize,
  isLoading,
  loadError,
  load,
  filters,
  programOptions,
  officeOptions,
  getStatusClass,
  viewRecord,
  getCard,
  getSwipeActions,
} = useProgramApplications()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Program Applications</h1>
      <Button variant="outline" size="icon" class="max-sm:size-10" aria-label="Refresh" title="Refresh" :disabled="isLoading" @click="load">
        <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
      </Button>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the applications</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <div class="flex flex-col gap-3 md:flex-row md:items-center">
      <div class="relative flex-1">
        <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="filters.search" type="search" placeholder="Search name" class="pl-9" aria-label="Search applications" />
      </div>
      <SearchSelect v-model="filters.program" :options="programOptions" class="w-full md:w-40" aria-label="Filter by program" />
      <SearchSelect v-model="filters.office" :options="officeOptions" class="w-full md:w-56" aria-label="Filter by office" />
    </div>

    <!-- ─── Phones and tablets: swipeable cards ─── -->
    <SwipeCardList
      class="xl:hidden"
      :items="rows"
      :item-key="(row) => row.id"
      :card="getCard"
      :actions="getSwipeActions"
      :loading="isLoading && rows.length === 0"
      primary-tone="primary"
      hint="Swipe left on an application for actions."
    >
      <template #empty>
        <p class="py-8 text-center text-sm text-muted-foreground">No applications found.</p>
      </template>
    </SwipeCardList>

    <!-- ─── Desktop: table ─── -->
    <div class="hidden rounded-lg border xl:block">
      <Table>
        <TableHeader class="bg-muted/40">
          <TableRow>
            <TableHead class="text-left">Jobseeker</TableHead>
            <TableHead>Program</TableHead>
            <TableHead>Office</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Applied</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="isLoading && rows.length === 0">
            <TableRow v-for="i in 5" :key="i">
              <TableCell colspan="6"><Skeleton class="h-8 w-full" /></TableCell>
            </TableRow>
          </template>
          <TableRow v-else-if="rows.length === 0">
            <TableCell colspan="6" class="h-32 text-sm text-muted-foreground">No applications found.</TableCell>
          </TableRow>
          <TableRow v-for="row in rows" v-else :key="row.id">
            <TableCell class="max-w-72 py-3 text-left whitespace-normal">
              <span class="block font-medium">{{ row.subject_name }}</span>
              <span v-if="row.home_town" class="block text-xs text-muted-foreground">{{ row.home_town }}</span>
            </TableCell>
            <TableCell>{{ row.program }}</TableCell>
            <TableCell>{{ row.office }}</TableCell>
            <TableCell>
              <Badge variant="outline" :class="getStatusClass(row)">{{ row.status }}</Badge>
            </TableCell>
            <TableCell class="tabular-nums">{{ formatDisplayDate(row.applied_at) }}</TableCell>
            <TableCell>
              <Button
                v-if="row.applicant_id"
                variant="ghost"
                size="icon"
                class="size-8"
                title="Open record"
                :aria-label="`Open the record of ${row.subject_name}`"
                @click="viewRecord(row)"
              >
                <Eye class="size-4 shrink-0" />
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <TablePagination v-if="total" v-model:page="page" :page-size="pageSize" :total="total" noun="applications" class="border-t-0 px-0" />
  </div>
</template>
