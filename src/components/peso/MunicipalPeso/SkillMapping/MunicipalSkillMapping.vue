<script setup lang="ts">
import { Eye, RefreshCw, Search, X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import BarangaySkillMap from './BarangaySkillMap.vue'
import { useMunicipalSkillMapping } from '@/composables/peso/municipalPeso/useMunicipalSkillMapping'

const {
  municipality,
  stats,
  visibleError,
  isLoading,
  showLoadingRow,
  tableRows,
  barangayCountLabel,
  barangayKey,
  clearSearch,
  searchQuery,
  selectedSkill,
  selectedBarangay,
  skillFilterOptions,
  filteredBarangays,
  hasActiveFilters,
  refresh,
  selectBarangay,
  setSelectedBarangay,
  selectSkillFilter,
  clearFilters,
  viewBarangay,
  getBarangayCard,
  getBarangaySwipeActions,
} = useMunicipalSkillMapping()
</script>

<template>
  <div class="flex h-[calc(100vh-7.5rem)] flex-col gap-4">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Skill Mapping</h1>
        <p class="text-sm text-muted-foreground">Applicants, terrain, and skills by barangay.</p>
      </div>
      <Button variant="outline" :disabled="isLoading" @click="refresh">
        <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
        <span class="ml-2">Refresh</span>
      </Button>
    </div>

    <div v-if="stats" class="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
      <div class="flex items-center gap-2.5 rounded-xl border bg-card p-2.5 shadow-2xs">
        <div>
          <p class="text-[11px] font-medium text-muted-foreground">Total Applicants</p>
          <p class="text-2xl leading-tight font-bold tabular-nums text-foreground">{{ stats.totalApplicants }}</p>
          <p class="text-[10px] text-muted-foreground">{{ stats.barangaysNote }}</p>
        </div>
      </div>
      <div class="flex items-center gap-2.5 rounded-xl border bg-card p-2.5 shadow-2xs">
        <div>
          <p class="text-[11px] font-medium text-muted-foreground">Lowland Applicants</p>
          <p class="text-2xl leading-tight font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {{ stats.lowlandApplicants }}
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2.5 rounded-xl border bg-card p-2.5 shadow-2xs">
        <div>
          <p class="text-[11px] font-medium text-muted-foreground">Upland Applicants</p>
          <p class="text-2xl leading-tight font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {{ stats.uplandApplicants }}
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2.5 rounded-xl border bg-card p-2.5 shadow-2xs">
        <div>
          <p class="text-[11px] font-medium text-muted-foreground">Wetland Applicants</p>
          <p class="text-2xl leading-tight font-bold tabular-nums text-sky-600 dark:text-sky-400">
            {{ stats.wetlandApplicants }}
          </p>
        </div>
      </div>
      <div class="col-span-2 flex items-center gap-2.5 rounded-xl border bg-card p-2.5 shadow-2xs sm:col-span-1">
        <div>
          <p class="text-[11px] font-medium text-muted-foreground">Unique Skills</p>
          <p class="text-2xl leading-tight font-bold tabular-nums text-foreground">{{ stats.uniqueSkills }}</p>
        </div>
      </div>
    </div>

    <div
      v-if="visibleError"
      class="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      {{ visibleError }}
    </div>

    <div class="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <!-- Barangay table -->
      <div class="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-background shadow-xs">
        <div class="shrink-0 space-y-3 border-b px-4 py-3">
          <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-semibold text-foreground">{{ municipality }}</p>
            <span class="text-xs text-muted-foreground">{{ barangayCountLabel }}</span>
          </div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div class="relative">
              <Search class="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input v-model="searchQuery" placeholder="Search barangay or skill..." class="h-8 pr-7 pl-8 text-xs" />
              <button
                v-if="searchQuery"
                class="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                @click="clearSearch"
              >
                <X class="size-3.5" />
              </button>
            </div>
            <div class="flex items-center gap-1.5">
              <SearchSelect v-model="selectedSkill" class="h-8 w-full text-xs" :options="skillFilterOptions" />
              <Button
                v-if="hasActiveFilters"
                variant="ghost"
                size="sm"
                class="h-8 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground"
                @click="clearFilters"
              >
                Clear
              </Button>
            </div>
          </div>
        </div>

        <div class="min-h-0 flex-1 overflow-auto">
          <SwipeCardList
            class="py-3 md:hidden"
            :items="filteredBarangays"
            :item-key="barangayKey"
            :card="getBarangayCard"
            :actions="getBarangaySwipeActions"
            :loading="isLoading"
            primary-tone="primary"
            hint="Swipe left on a barangay to view its applicants or find it on the map."
          >
            <template #empty>
              <p class="py-8 text-center text-sm text-muted-foreground">No barangays match your filter.</p>
            </template>
          </SwipeCardList>

          <div class="hidden md:block">
            <Table>
              <TableHeader class="sticky top-0 z-10 bg-background">
                <TableRow>
                  <TableHead class="text-left">Barangay</TableHead>
                  <TableHead>Terrain</TableHead>
                  <TableHead>Applicants</TableHead>
                  <TableHead>Top Skill</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-if="showLoadingRow">
                  <TableCell colspan="5" class="h-32 text-muted-foreground">
                    <div class="flex flex-col items-center justify-center gap-2">
                      <RefreshCw class="size-5 animate-spin" />
                      <span>Loading barangays...</span>
                    </div>
                  </TableCell>
                </TableRow>

                <template v-else-if="tableRows.length">
                  <TableRow
                    v-for="row in tableRows"
                    :key="row.name"
                    :class="['cursor-pointer transition-colors', { 'bg-primary/5 dark:bg-primary/10': row.isSelected }]"
                    @click="selectBarangay(row.name)"
                  >
                    <TableCell class="text-left font-medium whitespace-nowrap">{{ row.name }}</TableCell>
                    <TableCell>
                      <Badge variant="outline" :class="['text-[10px]', row.terrainClass]">{{ row.terrainLabel }}</Badge>
                    </TableCell>
                    <TableCell class="font-bold tabular-nums text-foreground">{{ row.applicantsCount }}</TableCell>
                    <TableCell>
                      <div class="mx-auto flex max-w-50 flex-wrap items-center justify-center gap-1">
                        <Badge
                          v-if="row.topSkill"
                          variant="secondary"
                          class="cursor-pointer px-1.5 py-0 text-[10px] transition hover:bg-primary hover:text-primary-foreground"
                          @click.stop="selectSkillFilter(row.topSkill.name)"
                        >
                          {{ row.topSkill.name }} ({{ row.topSkill.count }})
                        </Badge>
                        <span v-else class="text-[11px] text-muted-foreground italic">None</span>
                        <span v-if="row.moreSkillsLabel" class="text-[10px] whitespace-nowrap text-muted-foreground">
                          {{ row.moreSkillsLabel }}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell @click.stop>
                      <Button
                        size="sm"
                        variant="ghost"
                        class="h-8 px-2.5"
                        :disabled="!row.canView"
                        @click="viewBarangay(row.name)"
                      >
                        <Eye class="h-4 w-4" />
                        <span class="ml-1.5 text-xs">View</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                </template>

                <TableRow v-else>
                  <TableCell colspan="5" class="h-32 text-muted-foreground">No barangays match your filter.</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      <!-- Map -->
      <div class="flex min-h-80 w-full flex-col overflow-hidden lg:min-h-0">
        <BarangaySkillMap
          :town-name="municipality"
          :barangay-rows="filteredBarangays"
          :selected-barangay="selectedBarangay"
          @select-barangay="setSelectedBarangay"
          @view-barangay="viewBarangay"
        />
      </div>
    </div>
  </div>
</template>
