<script setup lang="ts">
import { toRef } from 'vue'
import { AlertCircle, Eye, Info, Search, X } from '@lucide/vue'
import JobVacancyFitCriteria from '@/components/JobVacancyFitCriteria.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useMunicipalVacancyCandidates } from '@/composables/peso/municipalPeso/useMunicipalVacancyCandidates'
import { FIT_DISCLAIMER } from '@/helpers/common/jobVacancyFitHelper'

/** The town's jobseekers who fit one vacancy (its details page); props in, the composable loads them */
const props = defineProps<{ vacancyId: string }>()

const {
  rows,
  total,
  isLoading,
  loadError,
  search,
  band,
  bandOptions,
  hasFilters,
  clearFilters,
  bandLabel,
  bandClass,
  metText,
  criteriaFor,
  criteriaAriaLabel,
  gapsText,
  viewCandidate,
  getCard,
  getSwipeActions,
} = useMunicipalVacancyCandidates(toRef(props, 'vacancyId'))
</script>

<template>
  <Card class="gap-0 py-0">
    <CardHeader class="border-b py-4">
      <CardTitle>Matching Jobseekers</CardTitle>
    </CardHeader>
    <CardContent class="space-y-4 p-4">
      <Alert v-if="loadError" variant="destructive">
        <AlertCircle />
        <AlertTitle>Couldn't load the matching jobseekers</AlertTitle>
        <AlertDescription>{{ loadError }}</AlertDescription>
      </Alert>

      <!-- Search and filter sit above the table -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div class="relative sm:col-span-2">
          <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input v-model="search" placeholder="Search name, barangay..." class="pr-9 pl-8" aria-label="Search jobseekers" />
          <Button
            v-if="search"
            variant="ghost"
            size="icon"
            class="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer"
            aria-label="Clear search"
            @click="search = ''"
          >
            <X class="size-4 shrink-0" />
          </Button>
        </div>
        <SearchSelect v-model="band" :options="bandOptions" class="w-full" aria-label="Filter by fit" />
      </div>

      <div class="flex items-center justify-between gap-2 text-sm">
        <span class="text-muted-foreground">
          {{ rows.length.toLocaleString() }}<template v-if="hasFilters"> of {{ total.toLocaleString() }}</template>
          jobseeker{{ rows.length === 1 ? '' : 's' }}
        </span>
        <Button v-if="hasFilters" variant="ghost" size="sm" class="h-7 cursor-pointer text-muted-foreground" @click="clearFilters">Clear filters</Button>
      </div>

      <!-- ─── Mobile: cards ─── -->
      <SwipeCardList
        class="md:hidden"
        :items="rows"
        :item-key="(row) => row.applicant_id"
        :card="getCard"
        :actions="getSwipeActions"
        :loading="isLoading"
        primary-tone="primary"
        hint="Swipe left on a jobseeker to view their record."
      >
        <template #empty>
          <p class="py-8 text-center text-sm text-muted-foreground">
            {{ hasFilters ? 'No jobseekers match the filters.' : 'None of your jobseekers fit this vacancy yet.' }}
          </p>
        </template>
      </SwipeCardList>

      <!-- ─── Desktop: table ─── -->
      <div class="hidden overflow-x-auto rounded-md border md:block">
        <Table>
          <TableHeader class="bg-muted/40">
            <TableRow>
              <TableHead class="text-left">Jobseeker</TableHead>
              <TableHead class="text-center">Barangay</TableHead>
              <TableHead class="text-center">Employment</TableHead>
              <TableHead class="text-center">Match</TableHead>
              <TableHead class="text-center">Requirements Met</TableHead>
              <TableHead class="text-center">Gaps</TableHead>
              <TableHead class="text-center">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="isLoading && rows.length === 0">
              <TableRow v-for="i in 5" :key="i">
                <TableCell colspan="7"><Skeleton class="h-8 w-full" /></TableCell>
              </TableRow>
            </template>

            <TableRow v-else-if="rows.length === 0">
              <TableCell colspan="7" class="h-32 text-center text-sm text-muted-foreground">
                {{ hasFilters ? 'No jobseekers match the filters.' : 'None of your jobseekers fit this vacancy yet.' }}
              </TableCell>
            </TableRow>

            <template v-else>
              <TableRow v-for="row in rows" :key="row.applicant_id">
                <TableCell class="max-w-64 py-3 text-left">
                  <span class="block truncate font-medium">{{ row.full_name }}</span>
                </TableCell>
                <TableCell class="py-3 text-center text-sm">{{ row.barangay ?? '—' }}</TableCell>
                <TableCell class="py-3 text-center text-sm">{{ row.employment_status ?? '—' }}</TableCell>
                <TableCell class="py-3 text-center">
                  <div class="grid justify-items-center gap-1">
                    <span class="text-sm font-semibold tabular-nums">{{ row.score }}%</span>
                    <Badge variant="outline" :class="bandClass(row)">{{ bandLabel(row) }}</Badge>
                  </div>
                </TableCell>
                <TableCell class="py-3 text-center text-sm tabular-nums">
                  <div class="flex items-center justify-center gap-1">
                    <div class="grid justify-items-center">
                      {{ metText(row) }}
                      <span v-if="row.unknown_count > 0" class="text-xs text-muted-foreground">{{ row.unknown_count }} to check</span>
                    </div>
                    <Popover>
                      <PopoverTrigger as-child>
                        <Button
                          variant="ghost"
                          size="icon"
                          class="size-7 shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                          :aria-label="criteriaAriaLabel(row)"
                        >
                          <Info class="size-4 shrink-0" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent class="w-80" align="end">
                        <div class="grid gap-3">
                          <div class="space-y-0.5">
                            <h4 class="text-sm font-semibold">Requirements</h4>
                            <p class="truncate text-xs text-muted-foreground">{{ row.full_name }}</p>
                          </div>
                          <div class="max-h-72 overflow-y-auto">
                            <JobVacancyFitCriteria :criteria="criteriaFor(row)" />
                          </div>
                          <div class="flex items-center justify-between border-t pt-2 text-sm font-semibold">
                            <span>Requirements Met</span>
                            <span class="tabular-nums">{{ metText(row) }}</span>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </TableCell>
                <TableCell class="max-w-56 py-3 text-center text-sm text-muted-foreground">{{ gapsText(row) }}</TableCell>
                <TableCell class="py-3 text-center">
                  <Button variant="outline" size="sm" class="h-8 cursor-pointer" @click="viewCandidate(row)">
                    <Eye class="size-4 shrink-0" />
                    View
                  </Button>
                </TableCell>
              </TableRow>
            </template>
          </TableBody>
        </Table>
      </div>

      <p class="text-xs text-muted-foreground">{{ FIT_DISCLAIMER }}</p>
    </CardContent>
  </Card>
</template>
