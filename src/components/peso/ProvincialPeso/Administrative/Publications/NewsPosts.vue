<script setup lang="ts">
import { FlexRender } from '@tanstack/vue-table'
import { Loader2, Newspaper, Plus } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SiteContentSection from '@/components/peso/ProvincialPeso/Administrative/SiteContents/SiteContentSection.vue'
import { useNewsPosts } from '@/composables/peso/provincialPeso/useNewsPosts'

const {
  table,
  posts,
  isLoading,
  errorMessage,
  isDeleting,
  isBulkDeleting,
  postToDelete,
  isDeleteDialogOpen,
  isBulkDeleteOpen,
  selectedIds,
  clearSelection,
  getRowCard,
  getRowSwipeActions,
  openNewPost,
  confirmDelete,
  confirmBulkDelete,
} = useNewsPosts()
</script>

<template>
  <SiteContentSection section-id="news" title="News & Updates">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <Input
        class="w-full sm:max-w-xs"
        placeholder="Search posts..."
        :model-value="(table.getColumn('title')?.getFilterValue() as string) ?? ''"
        @update:model-value="table.getColumn('title')?.setFilterValue($event)"
      />
      <Button @click="openNewPost">
        <Plus class="size-4" />
        New Post
      </Button>
    </div>

    <div
      v-if="errorMessage"
      class="rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <Empty v-if="!isLoading && !errorMessage && posts.length === 0" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Newspaper />
        </EmptyMedia>
        <EmptyTitle>No posts yet</EmptyTitle>
        <EmptyDescription>The section stays hidden on the What is PESO? page until a post is published.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button @click="openNewPost">
          <Plus class="size-4" />
          New Post
        </Button>
      </EmptyContent>
    </Empty>

    <template v-else>
      <!-- Bulk action bar (DESIGN.md 13.1) -->
      <div v-if="selectedIds.length > 0" class="flex items-center justify-between gap-4 rounded-md border bg-muted/50 px-4 py-2">
        <span class="text-sm text-muted-foreground">{{ selectedIds.length }} selected</span>
        <div class="flex items-center gap-2">
          <Button variant="ghost" size="sm" @click="clearSelection">Clear</Button>
          <Button variant="destructive" size="sm" :disabled="isBulkDeleting" @click="isBulkDeleteOpen = true">
            Delete selected
          </Button>
        </div>
      </div>

      <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
      <SwipeCardList
        class="md:hidden"
        :items="table.getRowModel().rows"
        :item-key="(row) => row.id"
        :card="(row) => getRowCard(row.original)"
        :actions="(row) => getRowSwipeActions(row.original)"
        :loading="isLoading && posts.length === 0"
        :is-selected="(row) => row.getIsSelected()"
        :all-selected="table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')"
        @toggle="(row, value) => row.toggleSelected(value)"
        @toggle-all="(value) => table.toggleAllPageRowsSelected(value)"
      >
        <template #empty>
          <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">No posts match the search.</p>
        </template>
      </SwipeCardList>

      <!-- Desktop: table -->
      <div class="hidden overflow-x-auto rounded-md border md:block">
        <Table>
          <TableHeader>
            <TableRow v-for="headerGroup in table.getHeaderGroups()" :key="headerGroup.id">
              <TableHead v-for="header in headerGroup.headers" :key="header.id">
                <FlexRender v-if="!header.isPlaceholder" :render="header.column.columnDef.header" :props="header.getContext()" />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="isLoading && posts.length === 0">
              <TableRow v-for="i in 4" :key="i">
                <TableCell v-for="col in table.getVisibleLeafColumns().length" :key="col">
                  <Skeleton class="h-4 w-full" />
                </TableCell>
              </TableRow>
            </template>

            <template v-else-if="table.getRowModel().rows.length">
              <TableRow
                v-for="row in table.getRowModel().rows"
                :key="row.id"
                :data-state="row.getIsSelected() ? 'selected' : undefined"
              >
                <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id">
                  <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
                </TableCell>
              </TableRow>
            </template>

            <TableRow v-else>
              <TableCell :colspan="table.getVisibleLeafColumns().length" class="h-24 text-center text-muted-foreground">
                No posts match the search.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <!-- Pagination -->
      <div class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
          {{ table.getFilteredRowModel().rows.length }} post{{ table.getFilteredRowModel().rows.length === 1 ? '' : 's' }}
        </p>
        <div class="flex justify-center gap-2 sm:justify-end">
          <Button variant="outline" size="sm" :disabled="!table.getCanPreviousPage()" @click="table.previousPage()">Previous</Button>
          <Button variant="outline" size="sm" :disabled="!table.getCanNextPage()" @click="table.nextPage()">Next</Button>
        </div>
      </div>
    </template>
  </SiteContentSection>

  <AlertDialog v-model:open="isDeleteDialogOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete post?</AlertDialogTitle>
        <AlertDialogDescription>
          <strong class="font-medium text-foreground">{{ postToDelete?.title }}</strong> and its photos will be permanently
          deleted from the public pages. This action cannot be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
        <Button variant="destructive" class="cursor-pointer" :disabled="isDeleting" @click="confirmDelete">
          <Loader2 v-if="isDeleting" class="size-4 shrink-0 animate-spin" />
          {{ isDeleting ? 'Deleting...' : 'Delete Post' }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>

  <AlertDialog v-model:open="isBulkDeleteOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete {{ selectedIds.length }} post{{ selectedIds.length === 1 ? '' : 's' }}?</AlertDialogTitle>
        <AlertDialogDescription>
          The selected posts and their photos will be permanently deleted from the public pages. This action cannot be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel class="cursor-pointer" :disabled="isBulkDeleting">Cancel</AlertDialogCancel>
        <Button variant="destructive" class="cursor-pointer" :disabled="isBulkDeleting" @click="confirmBulkDelete">
          <Loader2 v-if="isBulkDeleting" class="size-4 shrink-0 animate-spin" />
          {{ isBulkDeleting ? 'Deleting...' : `Delete ${selectedIds.length}` }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
