<script setup lang="ts">
import { ChevronRight, FileBarChart, Search, X } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { usePesoReports } from '@/composables/peso/usePesoReports'

// Shared by Provincial and Municipal PESO: one table per group of reports, each report opening its generate page
const { search, groups, noMatches, reportRoute, isGroupOpen, setGroupOpen, periodLabel, getCard, getSwipeActions } =
  usePesoReports()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <h1 class="text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
      Reports
    </h1>

    <div class="relative sm:max-w-sm">
      <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input v-model="search" placeholder="Search reports..." class="pr-9 pl-8" aria-label="Search reports" />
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

    <Empty v-if="noMatches" class="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Search />
        </EmptyMedia>
        <EmptyTitle>No matching reports</EmptyTitle>
        <EmptyDescription>Try another search.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" class="cursor-pointer" @click="search = ''">Clear search</Button>
      </EmptyContent>
    </Empty>

    <Collapsible
      v-for="group in groups"
      :key="group.id"
      as="section"
      class="group/collapsible space-y-3"
      :open="isGroupOpen(group.id)"
      @update:open="(open: boolean) => setGroupOpen(group.id, open)"
    >
      <!-- The table's title sits above it, outside the card; clicking it folds the table away -->
      <CollapsibleTrigger
        class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span class="flex items-center gap-1.5">
          <ChevronRight class="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
          <h2 class="text-lg font-semibold text-foreground">{{ group.title }}</h2>
        </span>
        <span class="text-sm text-muted-foreground">
          {{ group.reports.length.toLocaleString() }} report{{ group.reports.length === 1 ? '' : 's' }}
        </span>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <Card class="gap-0 py-0">
          <CardContent class="p-0">
            <!-- ─── Mobile: cards ─── -->
            <SwipeCardList
              class="p-3 md:hidden"
              :items="group.reports"
              :item-key="(report) => report.id"
              :card="getCard"
              :actions="getSwipeActions"
              primary-tone="primary"
              hint="Swipe left on a report to generate it."
            >
              <template #empty>
                <p class="py-8 text-center text-sm text-muted-foreground">{{ group.emptyText }}</p>
              </template>
            </SwipeCardList>

            <!-- ─── Desktop: table ─── -->
            <div class="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader class="bg-muted/40">
                  <TableRow>
                    <TableHead class="text-left">Report</TableHead>
                    <TableHead class="w-40 text-center">Period</TableHead>
                    <TableHead class="w-40 text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-if="group.reports.length === 0">
                    <TableCell colspan="3" class="h-24 text-center text-sm text-muted-foreground">{{ group.emptyText }}</TableCell>
                  </TableRow>
                  <TableRow v-for="report in group.reports" v-else :key="report.id">
                    <TableCell class="py-3 text-left font-medium">{{ report.title }}</TableCell>
                    <TableCell class="py-3 text-center text-sm text-muted-foreground">{{ periodLabel(report) }}</TableCell>
                    <TableCell class="py-3 text-center">
                      <Button variant="outline" size="sm" class="h-8 cursor-pointer" as-child>
                        <AppLink :to="reportRoute(report)">
                          <FileBarChart class="size-4 shrink-0" />
                          Generate
                        </AppLink>
                      </Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  </div>
</template>
