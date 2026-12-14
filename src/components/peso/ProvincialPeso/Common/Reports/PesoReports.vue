<script setup lang="ts">
import { ChevronRight, FileBarChart, Search, X } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import SearchSelect from '@/components/SearchSelect.vue'
import { usePesoReports } from '@/composables/peso/usePesoReports'

// Shared by Provincial and Municipal PESO: the catalog of reports, each opening its own generate page
const {
  subtitle,
  totalCount,
  search,
  category,
  categoryOptions,
  groups,
  resultCount,
  hasFilters,
  clearFilters,
  reportRoute,
} = usePesoReports()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <div class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
        Reports
      </h1>
      <p class="text-sm text-muted-foreground">{{ subtitle }}</p>
    </div>

    <Empty v-if="totalCount === 0" class="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileBarChart />
        </EmptyMedia>
        <EmptyTitle>No reports yet</EmptyTitle>
        <EmptyDescription>No reports yet.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div class="relative sm:col-span-2">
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
        <SearchSelect v-model="category" :options="categoryOptions" class="w-full" aria-label="Filter by category" />
      </div>

      <div class="flex items-center justify-between gap-2 text-sm">
        <span class="text-muted-foreground">
          {{ resultCount.toLocaleString() }} report{{ resultCount === 1 ? '' : 's' }}
        </span>
        <Button v-if="hasFilters" variant="ghost" size="sm" class="h-7 cursor-pointer text-muted-foreground" @click="clearFilters">
          Clear filters
        </Button>
      </div>

      <Empty v-if="resultCount === 0" class="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Search />
          </EmptyMedia>
          <EmptyTitle>No matching reports</EmptyTitle>
          <EmptyDescription>Try another search or category.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" class="cursor-pointer" @click="clearFilters">Clear filters</Button>
        </EmptyContent>
      </Empty>

      <section v-for="group in groups" :key="group.name" class="space-y-3">
        <h2 class="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{{ group.name }}</h2>
        <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AppLink
            v-for="report in group.items"
            :key="report.id"
            :to="reportRoute(report)"
            class="group rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Card class="h-full gap-0 py-0 transition-colors group-hover:border-primary/50 group-hover:bg-muted/40">
              <CardHeader class="flex flex-row items-start gap-3 p-4">
                <div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileBarChart class="size-4" />
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                  <CardTitle class="text-sm leading-snug">{{ report.title }}</CardTitle>
                  <CardDescription class="line-clamp-2 text-xs">{{ report.description }}</CardDescription>
                  <Badge v-if="report.usesDateRange === false" variant="outline" class="mt-1 text-[10px]">As of today</Badge>
                </div>
                <ChevronRight class="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </CardHeader>
            </Card>
          </AppLink>
        </div>
      </section>
    </template>
  </div>
</template>
