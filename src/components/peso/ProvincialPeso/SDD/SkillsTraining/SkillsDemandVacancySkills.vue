<script setup lang="ts">
import { FlexRender } from '@tanstack/vue-table'
import { AlertCircle, Check, Eye, X } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSkillsDemandVacancy } from '@/composables/peso/provincialPeso/useSkillsDemandVacancy'
import { vacancyStatusBadgeClass, vacancyStatusLabel } from '@/helpers/peso/provincialPeso/skillsTrainingHelper'

const {
  vacancy,
  vacancyDetails,
  rows,
  stats,
  isLoading,
  loadError,
  matches,
  isLoadingMatches,
  matchesError,
  matchName,
  matchLabel,
  isFullMatch,
  selectedMatch,
  isMatchOpen,
  openMatch,
  matchDetails,
  matchSkills,
  hasNarrowing,
  clearNarrowing,
  clearVacancy,
  table,
  columns,
  getCard,
  getSwipeActions,
  viewSkill,
} = useSkillsDemandVacancy()
</script>

<template>
  <div class="grid gap-0">
    <!-- The picked vacancy -->
    <div class="flex items-start justify-between gap-3 border-b px-4 py-3">
      <div class="flex min-w-0 items-start gap-2.5">
        <div class="min-w-0">
          <div class="flex min-w-0 items-center gap-2">
            <p class="truncate text-sm font-semibold">{{ vacancy?.position_title ?? 'Job vacancy' }}</p>
            <Badge v-if="vacancy" variant="outline" :class="['shrink-0', vacancyStatusBadgeClass(vacancy.is_open, vacancy.is_upcoming)]">
              {{ vacancyStatusLabel(vacancy.is_open, vacancy.is_upcoming) }}
            </Badge>
          </div>
          <p class="text-xs text-muted-foreground">{{ vacancyDetails }}</p>
        </div>
      </div>
      <Button variant="ghost" size="sm" class="shrink-0 cursor-pointer" @click="clearVacancy">
        <X class="size-4 shrink-0" />
        All skills
      </Button>
    </div>

    <dl class="grid grid-cols-2 gap-x-4 gap-y-2 border-b px-4 py-3 lg:grid-cols-4">
      <div v-for="stat in stats" :key="stat.label">
        <dt class="text-xs text-muted-foreground">{{ stat.label }}</dt>
        <dd class="text-lg font-bold tabular-nums">{{ stat.value.toLocaleString() }}</dd>
      </div>
    </dl>

    <Alert v-if="loadError" variant="destructive" class="m-4 w-auto">
      <AlertCircle />
      <AlertTitle>Couldn't load the vacancy's skills</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
    <SwipeCardList
      class="m-4 md:hidden"
      :items="table.getRowModel().rows"
      :item-key="(row) => row.id"
      :card="(row) => getCard(row.original)"
      :actions="(row) => getSwipeActions(row.original)"
      :loading="isLoading && rows.length === 0"
      primary-tone="primary"
    >
      <template #empty>
        <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">
          {{ hasNarrowing ? 'No skills of this vacancy match your filters.' : 'This vacancy lists no skill from the Skill List.' }}
        </p>
      </template>
    </SwipeCardList>

    <!-- Desktop: table -->
    <div class="hidden overflow-x-auto md:block">
      <Table>
        <TableHeader>
          <TableRow v-for="headerGroup in table.getHeaderGroups()" :key="headerGroup.id">
            <TableHead v-for="header in headerGroup.headers" :key="header.id">
              <FlexRender v-if="!header.isPlaceholder" :render="header.column.columnDef.header" :props="header.getContext()" />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="isLoading && rows.length === 0">
            <TableRow v-for="i in 3" :key="i">
              <TableCell v-for="col in columns.length" :key="col"><Skeleton class="h-4 w-full" /></TableCell>
            </TableRow>
          </template>
          <template v-else-if="table.getRowModel().rows.length">
            <TableRow v-for="row in table.getRowModel().rows" :key="row.id" class="cursor-pointer" @click="viewSkill(row.original)">
              <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id">
                <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
              </TableCell>
            </TableRow>
          </template>
          <TableRow v-else>
            <TableCell :colspan="columns.length" class="h-24 text-center text-muted-foreground">
              <template v-if="hasNarrowing">
                No skills of this vacancy match your filters.
                <Button variant="link" size="sm" class="cursor-pointer" @click="clearNarrowing">Clear filters</Button>
              </template>
              <template v-else>This vacancy lists no skill from the Skill List.</template>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>


    <p class="border-t px-4 py-3 text-xs text-muted-foreground">
      Demand: slots. Supply: jobseekers in {{ vacancy?.place ?? 'its municipality' }} with the skill. Surplus: supply left after the slots.
    </p>

    <!-- Best matches: the jobseekers who meet the most of the vacancy's required skills -->
    <section class="border-t px-4 py-3" aria-labelledby="vacancy-matches-title">
      <h3 id="vacancy-matches-title" class="text-sm font-semibold">Top 3 matches</h3>
      <p class="text-xs text-muted-foreground">Jobseekers in Agusan del Sur who meet the most of the required skills.</p>

      <Alert v-if="matchesError" variant="destructive" class="mt-3">
        <AlertCircle />
        <AlertTitle>Couldn't load the best matches</AlertTitle>
        <AlertDescription>{{ matchesError }}</AlertDescription>
      </Alert>
      <div v-else-if="isLoadingMatches && matches.length === 0" class="mt-3 grid gap-2" aria-busy="true">
        <Skeleton v-for="i in 3" :key="i" class="h-10 w-full" />
      </div>
      <p v-else-if="matches.length === 0" class="mt-3 rounded-md border py-6 text-center text-sm text-muted-foreground">
        No jobseeker has any of this vacancy's required skills yet.
      </p>
      <ol v-else class="mt-3 divide-y rounded-md border">
        <li v-for="(person, index) in matches" :key="person.applicant_id">
          <button
            type="button"
            class="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            @click="openMatch(person)"
          >
            <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">
              {{ index + 1 }}
            </span>
            <span class="min-w-0 flex-1 truncate text-sm font-medium">{{ matchName(person) }}</span>
            <Badge
              variant="outline"
              :class="['shrink-0 tabular-nums', isFullMatch(person) ? 'border-success/30 bg-success/10 text-success' : '']"
            >
              {{ matchLabel(person) }}
            </Badge>
            <Eye class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="sr-only">View details</span>
          </button>
        </li>
      </ol>
    </section>


    <!-- ─── A match: basic information, then the vacancy's required skills met (check) or not (X) ─── -->
    <Dialog v-model:open="isMatchOpen">
      <DialogContent class="flex max-h-[90vh] flex-col sm:max-w-lg">
        <DialogHeader class="shrink-0">
          <DialogTitle>{{ selectedMatch ? matchName(selectedMatch) : 'Jobseeker' }}</DialogTitle>
          <DialogDescription>
            {{ selectedMatch ? `Meets ${matchLabel(selectedMatch)} required by ${vacancy?.position_title ?? 'this vacancy'}` : '' }}
          </DialogDescription>
        </DialogHeader>

        <div class="grid min-h-0 gap-5 overflow-y-auto">
          <section aria-labelledby="match-info-title" class="grid gap-2">
            <h4 id="match-info-title" class="text-sm font-semibold">Basic information</h4>
            <dl class="grid gap-x-4 gap-y-2 rounded-md border p-3 sm:grid-cols-2">
              <div v-for="item in matchDetails" :key="item.label" class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ item.label }}</dt>
                <dd class="text-sm break-words">{{ item.value }}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="match-skills-title" class="grid gap-2">
            <h4 id="match-skills-title" class="text-sm font-semibold">Skills needed</h4>
            <ul class="divide-y rounded-md border">
              <li v-for="item in matchSkills" :key="item.name" class="flex items-center gap-2.5 px-3 py-2 text-sm">
                <Check v-if="item.met" class="size-4 shrink-0 text-success" aria-hidden="true" />
                <X v-else class="size-4 shrink-0 text-destructive" aria-hidden="true" />
                <span class="min-w-0 flex-1">{{ item.name }}</span>
                <span :class="['text-xs', item.met ? 'text-success' : 'text-destructive']">{{ item.met ? 'Has it' : 'Missing' }}</span>
              </li>
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>
