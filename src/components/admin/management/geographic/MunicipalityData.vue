<script setup lang="ts">
import { ArrowLeft, RefreshCw } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useMunicipalityPage } from '@/composables/admin/useMunicipalityPage'

const { municipality, barangayRows, isLoading, getCard, refresh } = useMunicipalityPage()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <Button variant="ghost" size="sm" class="-ml-2 self-start" as-child>
      <AppLink :to="{ name: 'geographic-data' }">
        <ArrowLeft class="size-4" />
        Back to Geographic Data
      </AppLink>
    </Button>

    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ municipality }}</h1>
      <Button variant="outline" size="sm" class="cursor-pointer self-start sm:self-auto" :disabled="isLoading" @click="refresh">
        <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
        Refresh
      </Button>
    </div>

    <Card class="gap-0 py-0">
      <CardContent class="p-0">
        <div class="border-b px-4 py-3 text-sm text-muted-foreground">{{ barangayRows.length }} barangay{{ barangayRows.length === 1 ? '' : 's' }}</div>

        <SwipeCardList class="p-3 md:hidden" :items="barangayRows" :item-key="(row) => row.name" :card="getCard" :loading="isLoading">
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">No barangays to show.</p>
          </template>
        </SwipeCardList>

        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader class="bg-muted/40">
              <TableRow>
                <TableHead class="text-left">Barangay</TableHead>
                <TableHead>LPII Tag</TableHead>
                <TableHead>Users</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && !barangayRows.length">
                <TableRow v-for="i in 5" :key="i">
                  <TableCell colspan="3"><Skeleton class="h-8 w-full" /></TableCell>
                </TableRow>
              </template>
              <TableRow v-else-if="!barangayRows.length">
                <TableCell colspan="3" class="h-32 text-center text-sm text-muted-foreground">No barangays to show.</TableCell>
              </TableRow>
              <template v-else>
                <TableRow v-for="row in barangayRows" :key="row.name">
                  <TableCell class="py-3 text-left font-medium">{{ row.name }}</TableCell>
                  <TableCell class="py-3 text-sm">{{ row.lpiiTag }}</TableCell>
                  <TableCell class="py-3 text-sm tabular-nums">{{ row.users }}</TableCell>
                </TableRow>
              </template>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
