<script setup lang="ts">
import SwipeCardList from '@/components/SwipeCardList.vue'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSiteContentsOverview } from '@/composables/peso/provincialPeso/useSiteContentsOverview'

/** Site Contents: one row per section of the public pages; Manage opens that section's page */
const { rows: sectionRows, openSection, getSectionCard, getSectionSwipeActions } = useSiteContentsOverview()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <!-- Header -->
    <div>
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Site Contents</h1>
      <p class="text-sm text-muted-foreground">Photos and banners of the public pages.</p>
    </div>

    <!-- Overview: one row per section; Manage opens its editor page.
         Sections are fixed, so no selection or bulk delete (DESIGN.md 13.1 rule 8) -->
    <SwipeCardList
      class="md:hidden"
      :items="sectionRows"
      :item-key="(row) => row.id"
      :card="getSectionCard"
      :actions="getSectionSwipeActions"
      primary-tone="primary"
      hint="Swipe left on a section to manage it."
    />

    <div class="hidden overflow-x-auto rounded-md border md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead class="pl-4 text-left">Section</TableHead>
            <TableHead>Shown on</TableHead>
            <TableHead>Items</TableHead>
            <TableHead class="pr-4 text-center"><span class="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="row in sectionRows" :key="row.id">
            <TableCell class="pl-4 text-left font-medium">{{ row.title }}</TableCell>
            <TableCell class="text-muted-foreground">{{ row.shownOn }}</TableCell>
            <TableCell class="text-muted-foreground tabular-nums">{{ row.items }}</TableCell>
            <TableCell class="pr-4 text-center">
              <Button variant="outline" size="sm" @click="openSection(row.id)">Manage</Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>
