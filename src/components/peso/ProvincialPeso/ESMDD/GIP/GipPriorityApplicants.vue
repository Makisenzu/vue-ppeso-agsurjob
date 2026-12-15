<script setup lang="ts">
import { computed } from 'vue'
import { ArrowLeft, Eye, Info, RefreshCw, Search, UserPlus, X } from '@lucide/vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { useGipPriorityApplicants } from '@/composables/peso/provincialPeso/useGipPriorityApplicants'
import { useTownScope } from '@/composables/peso/useTownScope'

const {
  priorityTotal,
  isPriorityLoading,
  paginatedPriorityList,
  availableMunicipalities,
  stats,
  searchQuery,
  selectedMunicipality,
  selectedTier,
  currentPage,
  pageSize,
  totalPages,
  handleRefresh,
  resetFilters,
  exportPriorityCsv,
  goBack,
  navigateToProfile,
  navigateToDeploy,
  getRankBadgeClass,
  getScoreColorClass,
  getScoreBreakdown,
  getCourseCode,
  getInitials,
  LPII_CONFIG,
  getPriorityCard,
  getPrioritySwipeActions,
} = useGipPriorityApplicants()
// A Municipal PESO's GIP is one town: name it, no municipality columns or filters
const { isTownOffice, areaLabel } = useTownScope()


const hasActiveFilters = computed(
  () => !!searchQuery.value || (!isTownOffice.value && selectedMunicipality.value !== 'ALL') || selectedTier.value !== 'ALL',
)

const kpis = computed(() => [
  { label: 'Total Ranked Applicants', value: stats.value.total, hint: isTownOffice.value ? `Assessed in ${areaLabel.value}` : 'Assessed across all municipalities' },
  { label: 'Highest Priority Score', value: stats.value.maxScore, suffix: '/ 100', hint: 'Top composite score achieved' },
  { label: 'Average Score', value: stats.value.avgScore, suffix: 'pts', hint: 'Mean rating among applicants' },
  { label: 'High Priority Tier (≥70)', value: stats.value.highCount, hint: 'Top-recommendation applicants' },
])
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <Button variant="ghost" size="sm" class="-ml-2 cursor-pointer" @click="goBack">
          <ArrowLeft class="size-4 shrink-0" />
          Back to Applicants
        </Button>
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Priority Ranking</h1>
        <p class="text-sm text-muted-foreground">
          Applicants ranked by their documents.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          class="cursor-pointer"
          :disabled="stats.total === 0"
          @click="exportPriorityCsv"
        >
          Export CSV
        </Button>
        <Button
          variant="outline"
          size="sm"
          class="cursor-pointer"
          :disabled="isPriorityLoading"
          @click="handleRefresh"
        >
          <RefreshCw :class="['size-4 shrink-0', isPriorityLoading && 'animate-spin']" />
          {{ isPriorityLoading ? 'Refreshing...' : 'Refresh' }}
        </Button>
      </div>
    </div>

    <!-- ─── KPI Cards ─── -->
    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card v-for="kpi in kpis" :key="kpi.label">
        <CardHeader>
          <CardDescription>{{ kpi.label }}</CardDescription>
          <Skeleton v-if="isPriorityLoading" class="h-8 w-16" />
          <CardTitle v-else class="text-2xl font-semibold tabular-nums">
            {{ kpi.value }}
            <span v-if="kpi.suffix" class="text-sm font-normal text-muted-foreground">{{ kpi.suffix }}</span>
          </CardTitle>
          <p class="text-xs text-muted-foreground">{{ kpi.hint }}</p>
        </CardHeader>
      </Card>
    </div>

    <!-- ─── Ranked Registry ─── -->
    <Card class="gap-0 py-0">
      <CardHeader class="gap-4 border-b py-4 [.border-b]:pb-4">
        <div class="space-y-1">
          <CardTitle class="text-base">Ranked Applicant Registry</CardTitle>
          <CardDescription>
            Showing {{ priorityTotal }} of {{ stats.total }} applicants
          </CardDescription>
        </div>

        <!-- Search & Filters -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div :class="['relative sm:col-span-2', isTownOffice ? 'lg:col-span-10' : 'lg:col-span-7']">
            <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              v-model="searchQuery"
              :placeholder="isTownOffice ? 'Search name, course, barangay, code...' : 'Search name, course, municipality, code...'"
              class="pr-9 pl-8"
              aria-label="Search priority applicants"
            />
            <Button
              v-if="searchQuery"
              variant="ghost"
              size="icon"
              class="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer"
              aria-label="Clear search"
              @click="searchQuery = ''"
            >
              <X class="size-4 shrink-0" />
            </Button>
          </div>

          <SearchSelect
            v-if="!isTownOffice"
            v-model="selectedMunicipality"
            :options="[{ value: 'ALL', label: 'All Municipalities' }, ...availableMunicipalities]"
            class="w-full lg:col-span-3"
            aria-label="Filter by municipality"
          />

          <SearchSelect
            v-model="selectedTier"
            :options="[{ value: 'ALL', label: 'All Score Tiers' }, { value: 'HIGH', label: 'High Priority (70–100)' }, { value: 'MODERATE', label: 'Moderate (40–69)' }, { value: 'BASELINE', label: 'Baseline (0–39)' }]"
            :class="['w-full lg:col-span-2', isTownOffice && 'sm:col-span-2']"
            aria-label="Filter by score tier"
          />
        </div>
      </CardHeader>

      <CardContent class="p-0">
        <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
        <SwipeCardList
          class="p-3 md:hidden"
          :items="paginatedPriorityList"
          :item-key="(record) => record.applicantId"
          :card="getPriorityCard"
          :actions="getPrioritySwipeActions"
          :loading="isPriorityLoading"
          primary-tone="primary"
          hint="Swipe left on an applicant to deploy or view the profile."
        >
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">
              {{ hasActiveFilters ? 'Try another search or filter.' : 'No priority applicants yet.' }}
            </p>
          </template>
        </SwipeCardList>

        <!-- Desktop: table -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader>
              <TableRow class="bg-muted/40 hover:bg-muted/40">
                <TableHead class="w-16 text-center">Rank</TableHead>
                <TableHead class="min-w-50">Applicant</TableHead>
                <TableHead class="text-center">{{ isTownOffice ? 'Barangay & LPII' : 'Municipality & LPII' }}</TableHead>
                <TableHead class="text-center">Course</TableHead>
                <TableHead class="w-40 text-center">Priority Score</TableHead>
                <TableHead class="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <!-- Loading -->
              <template v-if="isPriorityLoading">
                <TableRow v-for="n in 5" :key="`skeleton-${n}`">
                  <TableCell><Skeleton class="mx-auto size-6 rounded-full" /></TableCell>
                  <TableCell>
                    <div class="flex items-center gap-2.5">
                      <Skeleton class="size-8 rounded-full" />
                      <div class="space-y-1.5">
                        <Skeleton class="h-4 w-32" />
                        <Skeleton class="h-3 w-20" />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell><Skeleton class="mx-auto h-4 w-24" /></TableCell>
                  <TableCell><Skeleton class="mx-auto h-4 w-32" /></TableCell>
                  <TableCell><Skeleton class="mx-auto h-4 w-28" /></TableCell>
                  <TableCell><Skeleton class="mx-auto h-8 w-20" /></TableCell>
                </TableRow>
              </template>

              <!-- Empty -->
              <TableRow v-else-if="priorityTotal === 0" class="hover:bg-transparent">
                <TableCell colspan="6" class="p-0 whitespace-normal">
                  <Empty class="py-10">
                    <EmptyHeader>
                      <EmptyTitle>No priority applicants found</EmptyTitle>
                      <EmptyDescription>
                        {{ hasActiveFilters ? 'Try another search or filter.' : 'No applicants scored yet.' }}
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent v-if="hasActiveFilters">
                      <Button size="sm" variant="outline" class="cursor-pointer" @click="resetFilters">
                        Clear Filters
                      </Button>
                    </EmptyContent>
                  </Empty>
                </TableCell>
              </TableRow>

              <!-- Rows -->
              <template v-else>
                <TableRow v-for="record in paginatedPriorityList" :key="record.applicantId">
                  <TableCell class="text-center">
                    <Badge
                      variant="outline"
                      :class="['mx-auto size-7 justify-center rounded-full p-0 tabular-nums', getRankBadgeClass(record.rank)]"
                    >
                      {{ record.rank }}
                    </Badge>
                  </TableCell>

                  <TableCell>
                    <div class="flex items-center gap-2.5">
                      <Avatar class="size-8 shrink-0 border">
                        <AvatarFallback class="text-xs font-semibold">
                          {{ getInitials(record.fullName) }}
                        </AvatarFallback>
                      </Avatar>
                      <div class="flex min-w-0 flex-col">
                        <span class="truncate text-sm font-medium">{{ record.fullName }}</span>
                        <span class="text-xs text-muted-foreground">
                          <span class="font-mono">{{ record.code }}</span> · {{ record.gender }}<template v-if="record.age"> · {{ record.age }} y.o.</template>
                        </span>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell class="text-center">
                    <div class="flex flex-col items-center gap-1">
                      <span v-if="!isTownOffice" class="text-sm">{{ record.municipality }}</span>
                      <div class="flex items-center gap-1.5">
                        <Badge variant="outline" :class="LPII_CONFIG[record.lpiiTag]?.badgeClass">
                          {{ LPII_CONFIG[record.lpiiTag]?.label }}
                        </Badge>
                        <span class="truncate text-xs text-muted-foreground">{{ record.barangay }}</span>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell class="text-center">
                    <span class="mx-auto block max-w-50 truncate text-sm" :title="record.course">{{ getCourseCode(record.course) }}</span>
                  </TableCell>

                  <TableCell>
                    <div class="flex items-center justify-center gap-1.5">
                      <div class="flex w-full max-w-35 flex-col gap-1.5 p-1">
                        <span class="flex items-baseline justify-between text-sm">
                          <span :class="['tabular-nums', getScoreColorClass(record.totalPriorityScore)]">
                            {{ record.totalPriorityScore }}
                          </span>
                          <span class="text-xs text-muted-foreground">/ 100</span>
                        </span>
                        <Progress :model-value="record.totalPriorityScore" :max="100" class="h-1.5" />
                      </div>
                      <Popover>
                        <PopoverTrigger as-child>
                          <Button
                            variant="ghost"
                            size="icon"
                            class="size-7 shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                            :aria-label="`View accumulated scores for ${record.fullName}`"
                          >
                            <Info class="size-4 shrink-0" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent class="w-72" align="end">
                          <div class="grid gap-3">
                            <div class="space-y-0.5">
                              <h4 class="text-sm font-semibold">Accumulated Scores</h4>
                              <p class="truncate text-xs text-muted-foreground">{{ record.fullName }}</p>
                            </div>
                            <dl class="grid gap-2 text-sm">
                              <div v-for="item in getScoreBreakdown(record)" :key="item.label" class="flex items-center justify-between gap-4">
                                <dt class="text-muted-foreground">{{ item.label }}</dt>
                                <dd class="font-medium tabular-nums">{{ item.score }} / {{ item.max }}</dd>
                              </div>
                            </dl>
                            <div class="flex items-center justify-between border-t pt-2 text-sm font-semibold">
                              <span>Total Priority Score</span>
                              <span :class="['tabular-nums', getScoreColorClass(record.totalPriorityScore)]">
                                {{ record.totalPriorityScore }} / 100
                              </span>
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>
                  </TableCell>

                  <TableCell class="text-center">
                    <TooltipProvider>
                      <div class="flex items-center justify-center gap-1">
                        <Tooltip>
                          <TooltipTrigger as-child>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              class="cursor-pointer"
                              :aria-label="`View the profile of ${record.fullName}`"
                              @click="navigateToProfile(record)"
                            >
                              <Eye class="size-4 shrink-0" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Profile</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger as-child>
                            <Button
                              size="icon-sm"
                              class="cursor-pointer"
                              :aria-label="`Deploy ${record.fullName}`"
                              @click="navigateToDeploy(record)"
                            >
                              <UserPlus class="size-4 shrink-0" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Deploy</TooltipContent>
                        </Tooltip>
                      </div>
                    </TooltipProvider>
                  </TableCell>
                </TableRow>
              </template>
            </TableBody>
          </Table>
        </div>

        <!-- Pagination -->
        <div
          v-if="!isPriorityLoading && priorityTotal > 0"
          class="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row"
        >
          <div class="flex flex-col items-center gap-3 sm:flex-row">
            <p>
              Showing
              <span class="font-medium text-foreground">{{ (currentPage - 1) * pageSize + 1 }}</span>–<span class="font-medium text-foreground">{{ Math.min(currentPage * pageSize, priorityTotal) }}</span>
              of <span class="font-medium text-foreground">{{ priorityTotal }}</span> applicants
            </p>
            <SearchSelect
              v-model="pageSize"
              :options="[{ value: 10, label: '10 per page' }, { value: 25, label: '25 per page' }, { value: 50, label: '50 per page' }]"
              class="w-36"
              aria-label="Rows per page"
            />
          </div>
          <div class="flex flex-wrap items-center justify-center gap-1">
            <Button
              variant="outline"
              size="sm"
              class="cursor-pointer"
              :disabled="currentPage <= 1"
              @click="currentPage--"
            >
              Previous
            </Button>
            <Button
              v-for="p in totalPages"
              :key="p"
              size="icon"
              :variant="currentPage === p ? 'default' : 'ghost'"
              class="size-8 cursor-pointer"
              :aria-current="currentPage === p ? 'page' : undefined"
              @click="currentPage = p"
            >
              {{ p }}
            </Button>
            <Button
              variant="outline"
              size="sm"
              class="cursor-pointer"
              :disabled="currentPage >= totalPages"
              @click="currentPage++"
            >
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
