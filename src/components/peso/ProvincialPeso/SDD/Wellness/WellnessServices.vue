<script setup lang="ts">
import { AlertCircle, Eye, Loader2, Plus, RefreshCw, Search, Trash2, UsersRound, X } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useWellnessServices } from '@/composables/peso/provincialPeso/useWellnessServices'

const {
  services,
  rows,
  isLoading,
  loadError,
  reload,
  filters,
  categoryFilterOptions,
  whenFilterOptions,
  hasFilters,
  clearFilters,
  schedule,
  place,
  status,
  statusClass,
  categoryClass,
  openService,
  goToDemonstrators,
  pendingDelete,
  isDeleteOpen,
  isDeleting,
  requestDelete,
  confirmDelete,
  getCard,
  getSwipeActions,
  openCreate,
} = useWellnessServices()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Free Wellness Services</h1>
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" class="cursor-pointer" @click="goToDemonstrators">
          <UsersRound class="size-4 shrink-0" />
          Demonstrators
        </Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="isLoading" @click="reload">
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          Refresh
        </Button>
        <Button size="sm" class="cursor-pointer" @click="openCreate">
          <Plus class="size-4 shrink-0" />
          Add Wellness Service
        </Button>
      </div>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the wellness services</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <Card class="gap-0 py-0">
      <CardHeader class="gap-3 border-b py-4 [.border-b]:pb-4">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div class="relative sm:col-span-2">
            <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input v-model="filters.search" placeholder="Search title, location, demonstrator..." class="pr-9 pl-8" aria-label="Search wellness services" />
            <Button
              v-if="filters.search"
              variant="ghost"
              size="icon"
              class="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer"
              aria-label="Clear search"
              @click="filters.search = ''"
            >
              <X class="size-4 shrink-0" />
            </Button>
          </div>
          <SearchSelect v-model="filters.category" :options="categoryFilterOptions" class="w-full" aria-label="Filter by category" />
          <SearchSelect v-model="filters.when" :options="whenFilterOptions" class="w-full" aria-label="Filter by schedule" />
        </div>
      </CardHeader>

      <CardContent class="grid gap-0 p-0">
        <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
        <SwipeCardList
          class="m-4 md:hidden"
          :items="rows"
          :item-key="(service) => service.id"
          :card="getCard"
          :actions="getSwipeActions"
          :loading="isLoading && services.length === 0"
        >
          <template #empty>
            <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">
              {{ hasFilters ? 'No wellness services match your search.' : 'No wellness services yet.' }}
            </p>
          </template>
        </SwipeCardList>

        <!-- Desktop: table -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead class="text-center">Categories</TableHead>
                <TableHead class="text-center">Schedule</TableHead>
                <TableHead>Location</TableHead>
                <TableHead class="text-center">Status</TableHead>
                <TableHead class="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && services.length === 0">
                <TableRow v-for="i in 3" :key="i">
                  <TableCell v-for="col in 6" :key="col"><Skeleton class="h-4 w-full" /></TableCell>
                </TableRow>
              </template>
              <template v-else-if="rows.length">
                <TableRow v-for="service in rows" :key="service.id" class="cursor-pointer" @click="openService(service)">
                  <TableCell class="font-medium">
                    <span class="block max-w-[260px] truncate" :title="service.title">{{ service.title }}</span>
                  </TableCell>
                  <TableCell class="text-center">
                    <div class="flex flex-wrap items-center justify-center gap-1">
                      <Badge v-for="category in service.categories" :key="category" variant="outline" :class="categoryClass(category)">
                        {{ category }}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell class="text-center whitespace-nowrap tabular-nums">{{ schedule(service) }}</TableCell>
                  <TableCell>
                    <span class="block max-w-[240px] truncate" :title="place(service)">{{ place(service) }}</span>
                  </TableCell>
                  <TableCell class="text-center">
                    <Badge variant="outline" :class="statusClass(service)">{{ status(service) }}</Badge>
                  </TableCell>
                  <TableCell class="text-center" @click.stop>
                    <div class="flex items-center justify-center gap-1">
                      <Button variant="ghost" size="icon" class="size-8 cursor-pointer" title="View" aria-label="View" @click="openService(service)">
                        <Eye class="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        class="size-8 cursor-pointer text-destructive hover:text-destructive"
                        title="Delete"
                        aria-label="Delete"
                        @click="requestDelete(service)"
                      >
                        <Trash2 class="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              </template>
              <TableRow v-else>
                <TableCell :colspan="6" class="h-24 text-center text-muted-foreground">
                  <template v-if="hasFilters">
                    No wellness services match your search.
                    <Button variant="link" size="sm" class="cursor-pointer" @click="clearFilters">Clear filters</Button>
                  </template>
                  <template v-else>
                    No wellness services yet.
                    <Button variant="link" size="sm" class="cursor-pointer" @click="openCreate">Add the first one</Button>
                  </template>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <!-- ─── Delete confirmation ─── -->
    <AlertDialog v-model:open="isDeleteOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete "{{ pendingDelete?.title }}"?</AlertDialogTitle>
          <AlertDialogDescription>The wellness service and its demonstrator list will be permanently deleted.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
          <Button variant="destructive" class="cursor-pointer" :disabled="isDeleting" @click="confirmDelete">
            <Loader2 v-if="isDeleting" class="size-4 shrink-0 animate-spin" />
            {{ isDeleting ? 'Deleting...' : 'Delete' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
