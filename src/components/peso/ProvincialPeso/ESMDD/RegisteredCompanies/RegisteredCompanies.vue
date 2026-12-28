<script setup lang="ts">
import { Building2, FileSearch, Link2, Pencil, Plus, Printer, RefreshCw } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import TablePagination from '@/components/TablePagination.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useRegisteredCompanies } from '@/composables/peso/provincialPeso/useRegisteredCompanies'

const {
  search,
  municipality,
  municipalityOptions,
  status,
  statusOptions,
  toggleNameSort,
  toggleDateSort,
  page,
  pageSize,
  companies,
  total,
  isLoading,
  errorMessage,
  refresh,
  isFiltered,
  rowKey,
  isAccount,
  openCompany,
  canPrintForm2,
  openForm2,
  getRowCard,
  getRowSwipeActions,
  getLocation,
  formatDate,
  getStatusLabel,
  getStatusBadge,
  isPlainStatus,
  addRoute,
  linksRoute,
  form2Route,
} = useRegisteredCompanies()

const ICON_BUTTON = 'size-8 rounded-full bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground'
</script>

<template>
  <div class="w-full min-w-0 space-y-4">
    <!-- Header -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Registered Companies</h1>
      <div class="flex flex-wrap gap-2">
        <Button v-if="form2Route" variant="outline" as-child>
          <AppLink :to="form2Route">
            <Printer class="size-4" />
            NSRP Form 2
          </AppLink>
        </Button>
        <Button v-if="linksRoute" variant="outline" as-child>
          <AppLink :to="linksRoute">
            <Link2 class="size-4" />
            Company Links
          </AppLink>
        </Button>
        <Button as-child>
          <AppLink :to="addRoute">
            <Plus class="size-4" />
            Add Company
          </AppLink>
        </Button>
      </div>
    </div>

    <!-- Toolbar -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <Input v-model="search" class="w-full sm:w-64" placeholder="Search name or TIN..." aria-label="Search companies" />
        <SearchSelect
          v-model="municipality"
          :options="municipalityOptions"
          search-placeholder="Search municipality..."
          aria-label="Municipality"
          class="w-full sm:w-52"
        />
        <SearchSelect v-model="status" :options="statusOptions" aria-label="Status" class="w-full sm:w-40" />
      </div>
      <Button variant="outline" class="self-end sm:self-auto" :disabled="isLoading" @click="refresh">
        <RefreshCw class="size-4" :class="{ 'animate-spin': isLoading }" />
        <span class="hidden sm:inline">Refresh</span>
      </Button>
    </div>

    <!-- Error Banner -->
    <div
      v-if="errorMessage"
      class="rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <!-- Empty State -->
    <Empty v-else-if="!isLoading && companies.length === 0" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Building2 />
        </EmptyMedia>
        <EmptyTitle>{{ isFiltered ? 'No matching companies' : 'No registered companies yet' }}</EmptyTitle>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <!-- Mobile: cards (DESIGN.md 13.2) -->
      <SwipeCardList
        class="xl:hidden"
        :items="companies"
        :item-key="rowKey"
        :card="getRowCard"
        :actions="getRowSwipeActions"
        primary-tone="primary"
        :loading="isLoading && companies.length === 0"
      />

      <!-- Desktop: table -->
      <div class="hidden overflow-x-auto rounded-md border xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="text-left">
                <Button variant="ghost" class="-mx-3" @click="toggleNameSort">Company</Button>
              </TableHead>
              <TableHead>TIN</TableHead>
              <TableHead>Industry</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Company Status</TableHead>
              <TableHead>
                <Button variant="ghost" class="-mx-3" @click="toggleDateSort">Registered</Button>
              </TableHead>
              <TableHead><span class="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="isLoading && companies.length === 0">
              <TableRow v-for="i in 5" :key="i">
                <TableCell v-for="col in 8" :key="col">
                  <Skeleton class="h-4 w-full" />
                </TableCell>
              </TableRow>
            </template>
            <TableRow v-for="row in companies" v-else :key="rowKey(row)" :class="{ 'opacity-60': isLoading }">
              <TableCell class="text-left">
                <div class="min-w-[200px] space-y-0.5">
                  <div class="font-medium">{{ row.business_name }}</div>
                  <div v-if="row.trade_name" class="text-xs text-muted-foreground">{{ row.trade_name }}</div>
                </div>
              </TableCell>
              <TableCell class="whitespace-nowrap text-sm tabular-nums">{{ row.tin || '—' }}</TableCell>
              <TableCell>
                <div class="mx-auto max-w-[180px] truncate max-2xl:max-w-28 text-sm">{{ row.industry_line || '—' }}</div>
              </TableCell>
              <TableCell>
                <div class="mx-auto max-w-[200px] truncate max-2xl:max-w-32 text-sm">{{ getLocation(row) }}</div>
              </TableCell>
              <TableCell>
                <div class="space-y-0.5 text-sm">
                  <div class="mx-auto max-w-[200px] truncate max-2xl:max-w-32">{{ row.contact_email || '—' }}</div>
                  <div v-if="row.contact_number" class="text-xs text-muted-foreground">{{ row.contact_number }}</div>
                </div>
              </TableCell>
              <TableCell>
                <span v-if="isPlainStatus" class="text-sm">{{ getStatusLabel(row) }}</span>
                <Badge v-else variant="outline" :class="getStatusBadge(row)">{{ getStatusLabel(row) }}</Badge>
              </TableCell>
              <TableCell class="text-sm">{{ formatDate(row.registered_at) }}</TableCell>
              <TableCell>
                <div class="flex justify-center gap-2">
                  <Button
                    size="icon"
                    :class="ICON_BUTTON"
                    :title="isAccount(row) ? 'Review' : 'Edit'"
                    :aria-label="`${isAccount(row) ? 'Review' : 'Edit'}: ${row.business_name}`"
                    @click="openCompany(row)"
                  >
                    <FileSearch v-if="isAccount(row)" class="size-4" />
                    <Pencil v-else class="size-4" />
                  </Button>
                  <Button
                    v-if="canPrintForm2(row)"
                    size="icon"
                    :class="ICON_BUTTON"
                    title="NSRP Form 2"
                    :aria-label="`NSRP Form 2: ${row.business_name}`"
                    @click="openForm2(row)"
                  >
                    <Printer class="size-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <TablePagination v-if="total" v-model:page="page" :page-size="pageSize" :total="total" noun="companies" class="border-t-0 px-0" />
    </template>
  </div>
</template>
