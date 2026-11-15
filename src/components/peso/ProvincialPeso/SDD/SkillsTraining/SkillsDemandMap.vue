<script setup lang="ts">
import { AlertCircle, Search, X } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { useSkillsDemandMap } from '@/composables/peso/provincialPeso/useSkillsDemandMap'
import SkillsDemandMapbox from './SkillsDemandMapbox.vue'

const {
  rows,
  visibleRows,
  filters,
  search,
  selected,
  isLoading,
  loadError,
  isCourses,
  viewOptions,
  categoryOptions,
  levelOptions,
  supplyOptions,
  stats,
  rowSubtitle,
  toneSwatch,
  isSelected,
  selectPlace,
  setSelected,
  viewItem,
} = useSkillsDemandMap()
</script>

<template>
  <div class="flex flex-col gap-6">
    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the {{ isCourses ? 'course' : 'skills' }} demand map</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <!-- ─── Totals ─── -->
    <dl class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card v-for="stat in stats" :key="stat.label" class="py-4">
        <CardContent class="px-4">
          <dt class="text-xs text-muted-foreground sm:text-sm">{{ stat.label }}</dt>
          <dd class="text-2xl font-bold tabular-nums">{{ stat.value.toLocaleString() }}</dd>
        </CardContent>
      </Card>
    </dl>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <!-- ─── Municipalities ─── -->
      <Card class="gap-0 py-0 lg:h-[640px]">
        <CardContent class="flex min-h-0 flex-1 flex-col p-0">
          <div class="grid shrink-0 grid-cols-1 gap-3 border-b p-4 sm:grid-cols-3">
            <div class="relative sm:col-span-3">
              <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input v-model="search" placeholder="Search municipality..." class="pr-9 pl-8" aria-label="Search municipalities" />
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
            <SearchSelect v-model="filters.view" :options="viewOptions" class="w-full" aria-label="Count by skill or by course" />
            <SearchSelect v-if="isCourses" v-model="filters.level" :options="levelOptions" class="w-full" aria-label="Filter by course level" />
            <SearchSelect v-else v-model="filters.category" :options="categoryOptions" class="w-full" aria-label="Filter by skill category" />
            <SearchSelect v-model="filters.supply" :options="supplyOptions" class="w-full" aria-label="Who counts as supply" />
          </div>

          <!-- Column labels -->
          <div class="grid shrink-0 grid-cols-[minmax(0,1fr)_repeat(4,4rem)] gap-2 border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">
            <span>Municipality</span>
            <span class="text-right">Demand</span>
            <span class="text-right">Supply</span>
            <span class="text-right">Gap</span>
            <span class="text-right">Can supply</span>
          </div>

          <div class="max-h-[420px] min-h-0 flex-1 overflow-y-auto lg:max-h-none">
            <template v-if="isLoading && rows.length === 0">
              <div v-for="i in 6" :key="i" class="border-b px-4 py-3"><Skeleton class="h-4 w-full" /></div>
            </template>
            <ul v-else-if="visibleRows.length">
              <li v-for="row in visibleRows" :key="row.place_key">
                <button
                  type="button"
                  :aria-pressed="isSelected(row)"
                  class="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_repeat(4,4rem)] items-center gap-2 border-b px-4 py-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                  :class="isSelected(row) && 'bg-primary/10 hover:bg-primary/10'"
                  @click="selectPlace(row.place)"
                >
                  <span class="grid min-w-0 gap-0.5">
                    <span class="flex min-w-0 items-center gap-1.5">
                      <span :class="['size-2 shrink-0 rounded-full', toneSwatch(row)]" />
                      <span class="truncate text-sm font-medium">{{ row.place }}</span>
                    </span>
                    <span class="truncate text-xs text-muted-foreground tabular-nums">{{ rowSubtitle(row) }}</span>
                  </span>
                  <span class="text-right text-sm tabular-nums">{{ row.demand.toLocaleString() }}</span>
                  <span class="text-right text-sm tabular-nums">{{ row.supply.toLocaleString() }}</span>
                  <span class="text-right text-sm tabular-nums" :class="row.gap > 0 ? 'font-semibold text-destructive' : 'text-muted-foreground'">
                    {{ row.gap.toLocaleString() }}
                  </span>
                  <span class="text-right text-sm tabular-nums" :class="row.can_supply > 0 ? 'font-semibold text-success' : 'text-muted-foreground'">
                    {{ row.can_supply.toLocaleString() }}
                  </span>
                </button>
              </li>
            </ul>
            <p v-else class="py-8 text-center text-sm text-muted-foreground">
              {{ search ? 'No municipality matches your search.' : isCourses ? 'No course on record or asked for yet.' : 'No vacancy lists a required skill yet.' }}
            </p>
          </div>
        </CardContent>
      </Card>

      <!-- ─── Map ─── -->
      <div class="h-[480px] lg:h-[640px]">
        <SkillsDemandMapbox :rows="rows" :selected="selected" :view="filters.view" @select="setSelected" @view-item="viewItem" />
      </div>
    </div>
  </div>
</template>
