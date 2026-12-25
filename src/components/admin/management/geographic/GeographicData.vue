<script setup lang="ts">
import { Eye, RefreshCw } from '@lucide/vue'
import MapboxMap from './MapboxMap.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useGeographicSummary } from '@/composables/admin/useGeographicSummary'

const {
  municipalityRows,
  isLoading,
  refreshRecords,
  selectedProvince,
  selectedMunicipality,
  viewMunicipality,
  getCard,
  getSwipeActions,
} = useGeographicSummary()
</script>

<template>
  <!-- From lg up the page fills the screen: the table scrolls beside the map -->
  <div class="flex flex-col gap-6 pb-12 lg:h-[calc(100vh-7.5rem)] lg:pb-0">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Geographic Data</h1>
      <Button variant="outline" size="sm" class="cursor-pointer self-start sm:self-auto" :disabled="isLoading" @click="refreshRecords">
        <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
        Refresh
      </Button>
    </div>

    <div class="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <Card class="min-h-0 gap-0 overflow-hidden py-0">
        <CardContent class="min-h-0 flex-1 overflow-auto p-0">
          <SwipeCardList
            class="p-3 md:hidden"
            :items="municipalityRows"
            :item-key="(row) => row.name"
            :card="getCard"
            :actions="getSwipeActions"
            :loading="isLoading"
            primary-tone="primary"
            hint="Swipe left on a municipality to view it."
          >
            <template #empty>
              <p class="py-8 text-center text-sm text-muted-foreground">No municipalities to show.</p>
            </template>
          </SwipeCardList>

          <div class="hidden md:block">
            <Table>
              <TableHeader class="sticky top-0 z-10 bg-muted">
                <TableRow>
                  <TableHead class="text-left">Municipality</TableHead>
                  <TableHead>Barangays</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead>Lowland</TableHead>
                  <TableHead>Upland</TableHead>
                  <TableHead>Wetland</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <template v-if="isLoading">
                  <TableRow v-for="i in 5" :key="i">
                    <TableCell colspan="7"><Skeleton class="h-8 w-full" /></TableCell>
                  </TableRow>
                </template>
                <TableRow v-else-if="!municipalityRows.length">
                  <TableCell colspan="7" class="h-32 text-center text-sm text-muted-foreground">No municipalities to show.</TableCell>
                </TableRow>
                <template v-else>
                  <TableRow v-for="row in municipalityRows" :key="row.name">
                    <TableCell class="text-left font-medium">{{ row.name }}</TableCell>
                    <TableCell class="tabular-nums">{{ row.barangays }}</TableCell>
                    <TableCell class="tabular-nums">{{ row.users }}</TableCell>
                    <TableCell class="tabular-nums">{{ row.lowlandUsers }}</TableCell>
                    <TableCell class="tabular-nums">{{ row.uplandUsers }}</TableCell>
                    <TableCell class="tabular-nums">{{ row.wetlandUsers }}</TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm" class="h-8 cursor-pointer" @click="viewMunicipality(row)">
                        <Eye class="size-4 shrink-0" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                </template>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div class="h-144 min-h-0 w-full overflow-hidden lg:h-auto">
        <MapboxMap height-class="h-full" :selected-province="selectedProvince" :selected-municipality="selectedMunicipality" />
      </div>
    </div>
  </div>
</template>
