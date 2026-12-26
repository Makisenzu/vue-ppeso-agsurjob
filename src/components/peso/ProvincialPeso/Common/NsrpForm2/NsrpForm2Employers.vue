<script setup lang="ts">
import { Building2, FileText } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import SearchSelect from '@/components/SearchSelect.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import TablePagination from '@/components/TablePagination.vue'
import { useNsrpForm2Employers } from '@/composables/peso/useNsrpForm2Employers'

// Shared by Provincial and Municipal PESO: pick the employers whose NSRP Form 2 to generate
const {
  search,
  municipality,
  municipalityOptions,
  page,
  pageSize,
  employers,
  total,
  isLoading,
  errorMessage,
  getLocation,
  selectedCount,
  maxEmployers,
  isFull,
  isSelected,
  toggle,
  togglePage,
  pageSelection,
  clearSelection,
  generateOne,
  generateSelected,
  getRowCard,
  getRowSwipeActions,
} = useNsrpForm2Employers()
</script>

<template>
  <div class="w-full min-w-0 space-y-4">
    <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">NSRP Form 2</h1>

    <!-- Toolbar -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <Input v-model="search" class="w-full sm:w-64" placeholder="Search employer or TIN..." aria-label="Search employers" />
        <SearchSelect
          v-model="municipality"
          :options="municipalityOptions"
          search-placeholder="Search municipality..."
          aria-label="Municipality"
          class="w-full sm:w-48"
        />
      </div>
      <div class="flex items-center justify-end gap-2">
        <Button v-if="selectedCount" variant="ghost" @click="clearSelection">Clear</Button>
        <Button class="flex-1 sm:flex-none" :disabled="!selectedCount" @click="generateSelected">
          <FileText class="size-4" />
          Generate{{ selectedCount ? ` (${selectedCount})` : '' }}
        </Button>
      </div>
    </div>
    <p v-if="isFull" class="text-sm text-muted-foreground">Up to {{ maxEmployers }} employers can be generated at a time.</p>

    <!-- Error -->
    <div
      v-if="errorMessage"
      class="rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <Empty v-else-if="!isLoading && employers.length === 0" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Building2 />
        </EmptyMedia>
        <EmptyTitle>No employers found</EmptyTitle>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <!-- Mobile: cards (DESIGN.md 13.2) -->
      <SwipeCardList
        class="md:hidden"
        :items="employers"
        :item-key="(row) => row.id"
        :card="getRowCard"
        :actions="getRowSwipeActions"
        :is-selected="isSelected"
        :all-selected="pageSelection"
        primary-tone="primary"
        :loading="isLoading && employers.length === 0"
        @toggle="toggle"
        @toggle-all="togglePage"
      />

      <!-- Desktop: table -->
      <div class="hidden overflow-x-auto rounded-md border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="w-12">
                <div class="flex justify-center">
                  <Checkbox
                    :model-value="pageSelection"
                    aria-label="Select all on this page"
                    @update:model-value="(value) => togglePage(value === true)"
                  />
                </div>
              </TableHead>
              <TableHead class="text-left">Employer</TableHead>
              <TableHead>TIN</TableHead>
              <TableHead>Industry</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Contact Person</TableHead>
              <TableHead class="w-16"><span class="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="isLoading && employers.length === 0">
              <TableRow v-for="row in 5" :key="row">
                <TableCell v-for="cell in 7" :key="cell">
                  <Skeleton class="h-4 w-full" />
                </TableCell>
              </TableRow>
            </template>
            <TableRow v-for="row in employers" v-else :key="row.id" :class="{ 'opacity-60': isLoading }">
              <TableCell>
                <div class="flex justify-center">
                  <Checkbox
                    :model-value="isSelected(row)"
                    :disabled="isFull && !isSelected(row)"
                    :aria-label="`Select ${row.business_name}`"
                    @update:model-value="(value) => toggle(row, value === true)"
                  />
                </div>
              </TableCell>
              <TableCell class="text-left">
                <p class="font-medium">{{ row.business_name }}</p>
                <p v-if="row.trade_name" class="text-xs text-muted-foreground">{{ row.trade_name }}</p>
              </TableCell>
              <TableCell>{{ row.tin || '—' }}</TableCell>
              <TableCell>{{ row.industry_line || '—' }}</TableCell>
              <TableCell>{{ getLocation(row) }}</TableCell>
              <TableCell>{{ row.contact_person_name || '—' }}</TableCell>
              <TableCell>
                <div class="flex justify-center">
                  <Button
                    size="icon"
                    class="size-8 rounded-full bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground"
                    title="Generate"
                    :aria-label="`Generate the form of ${row.business_name}`"
                    @click="generateOne(row)"
                  >
                    <FileText class="size-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <TablePagination v-if="total" v-model:page="page" :page-size="pageSize" :total="total" noun="employers" class="border-t-0 px-0" />
    </template>
  </div>
</template>
