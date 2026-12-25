<script setup lang="ts">
import { AlertCircle, Eye, RefreshCw, Search, X } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import TablePagination from '@/components/TablePagination.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSystemDirectory } from '@/composables/admin/useSystemDirectory'
import { formatDate, getStatusBadgeClass } from '@/helpers/admin/systemDirectoryHelper'
import { formatRoleLabel, getRoleBadgeClass } from '@/helpers/admin/userAccountsHelper'

const {
  pageSize,
  statusOptions,
  fileOptions,
  sortOptions,
  placeFilters,
  setPlace,
  records,
  totalCount,
  isLoading,
  errorMessage,
  filters,
  page,
  hasFilters,
  clearFilters,
  refresh,
  viewRecord,
  recordName,
  recordDetail,
  filesLabel,
  placeLabel,
  getCard,
  getSwipeActions,
} = useSystemDirectory()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Directory</h1>
        <p class="text-sm text-muted-foreground">Applicants and companies, with their submitted files.</p>
      </div>
      <Button variant="outline" size="sm" class="cursor-pointer self-start sm:self-auto" :disabled="isLoading" @click="refresh">
        <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
        Refresh
      </Button>
    </div>

    <Alert v-if="errorMessage" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the directory</AlertTitle>
      <AlertDescription>{{ errorMessage }}</AlertDescription>
    </Alert>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div class="relative sm:col-span-2 lg:col-span-3">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="filters.search" placeholder="Search name or company..." class="pr-9 pl-8" aria-label="Search the directory" />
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
      <SearchSelect v-model="filters.status" :options="statusOptions" class="w-full" aria-label="Filter by status" />
      <SearchSelect v-model="filters.files" :options="fileOptions" class="w-full" aria-label="Filter by submitted files" />
      <SearchSelect
        v-for="place in placeFilters"
        :key="place.key"
        :model-value="place.value"
        :options="place.options"
        class="w-full"
        :aria-label="place.label"
        @update:model-value="setPlace(place.key, $event)"
      />
      <SearchSelect v-model="filters.sort" :options="sortOptions" class="w-full" aria-label="Sort the directory" />
    </div>

    <Card class="gap-0 py-0">
      <CardContent class="p-0">
        <div class="flex items-center justify-between gap-2 border-b px-4 py-3 text-sm">
          <span class="text-muted-foreground">{{ totalCount.toLocaleString() }} record{{ totalCount === 1 ? '' : 's' }}</span>
          <Button v-if="hasFilters" variant="ghost" size="sm" class="h-7 cursor-pointer text-muted-foreground" @click="clearFilters">Clear filters</Button>
        </div>

        <!-- Mobile: cards -->
        <SwipeCardList
          class="p-3 md:hidden"
          :items="records"
          :item-key="(record) => record.id"
          :card="getCard"
          :actions="getSwipeActions"
          :loading="isLoading"
          primary-tone="primary"
          hint="Swipe left on a record to view it."
        >
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">{{ hasFilters ? 'No records match the filters.' : 'No records yet.' }}</p>
          </template>
        </SwipeCardList>

        <!-- Desktop: table -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader class="bg-muted/40">
              <TableRow>
                <TableHead class="text-left">Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Files</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && records.length === 0">
                <TableRow v-for="i in 5" :key="i">
                  <TableCell colspan="7"><Skeleton class="h-8 w-full" /></TableCell>
                </TableRow>
              </template>

              <TableRow v-else-if="records.length === 0">
                <TableCell colspan="7" class="h-32 text-center text-sm text-muted-foreground">
                  {{ hasFilters ? 'No records match the filters.' : 'No records yet.' }}
                </TableCell>
              </TableRow>

              <template v-else>
                <TableRow v-for="record in records" :key="record.id">
                  <TableCell class="max-w-72 py-3 text-left">
                    <div class="grid gap-0.5">
                      <span class="truncate font-medium">{{ recordName(record) }}</span>
                      <span v-if="recordDetail(record)" class="truncate text-xs text-muted-foreground">{{ recordDetail(record) }}</span>
                    </div>
                  </TableCell>
                  <TableCell class="py-3">
                    <Badge variant="outline" :class="getRoleBadgeClass(record.role)">{{ formatRoleLabel(record.role) }}</Badge>
                  </TableCell>
                  <TableCell :class="['py-3 text-sm', !record.documentCount && 'text-muted-foreground']">{{ filesLabel(record) }}</TableCell>
                  <TableCell class="py-3">
                    <Badge variant="outline" :class="['capitalize', getStatusBadgeClass(record.status)]">{{ record.status || 'Unknown' }}</Badge>
                  </TableCell>
                  <TableCell class="py-3 text-sm">
                    <span class="mx-auto block max-w-56 truncate" :title="placeLabel(record)">{{ placeLabel(record) }}</span>
                  </TableCell>
                  <TableCell class="py-3 text-sm tabular-nums">{{ formatDate(record.created_at) }}</TableCell>
                  <TableCell class="py-3">
                    <Button variant="outline" size="sm" class="h-8 cursor-pointer" @click="viewRecord(record)">
                      <Eye class="size-4 shrink-0" />
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              </template>
            </TableBody>
          </Table>
        </div>

        <TablePagination v-model:page="page" :page-size="pageSize" :total="totalCount" noun="records" />
      </CardContent>
    </Card>
  </div>
</template>
