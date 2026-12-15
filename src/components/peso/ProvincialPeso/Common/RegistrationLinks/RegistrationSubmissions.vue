<script setup lang="ts">
import { ArrowLeft, Inbox, RefreshCw, Search, X } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useRegistrationSubmissions } from '@/composables/peso/useRegistrationSubmissions'

const {
  rows,
  total,
  page,
  totalPages,
  isLoading,
  loadError,
  status,
  statusOptions,
  linkId,
  linkOptions,
  search,
  loadPage,
  goToPage,
  openForm,
  backToLinks,
  fullName,
  statusLabel,
  statusBadge,
  formatDate,
  formatDateTime,
} = useRegistrationSubmissions()
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Submitted Forms</h1>
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" class="cursor-pointer" @click="backToLinks">
          <ArrowLeft class="size-4 shrink-0" />
          Registration Links
        </Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="isLoading" @click="loadPage()">
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          {{ isLoading ? 'Refreshing...' : 'Refresh' }}
        </Button>
      </div>
    </div>

    <Card class="gap-0 py-0">
      <CardHeader class="border-b py-4 [.border-b]:pb-4">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div class="relative sm:col-span-2">
            <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input v-model="search" placeholder="Search name..." class="pr-9 pl-8" aria-label="Search forms" />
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
          <SearchSelect v-model="status" :options="statusOptions" class="w-full" aria-label="Filter by status" />
          <SearchSelect v-model="linkId" :options="linkOptions" class="w-full" aria-label="Filter by link" />
        </div>
      </CardHeader>

      <CardContent class="p-0">
        <Table>
          <TableHeader>
            <TableRow class="bg-muted/40 hover:bg-muted/40">
              <TableHead class="min-w-52 px-4 text-left">Jobseeker</TableHead>
              <TableHead class="text-center">Date of Birth</TableHead>
              <TableHead class="text-center">Address</TableHead>
              <TableHead class="text-center">Contact</TableHead>
              <TableHead class="text-center">Link</TableHead>
              <TableHead class="text-center">Sent</TableHead>
              <TableHead class="text-center">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="isLoading && rows.length === 0">
              <TableRow v-for="n in 5" :key="n">
                <TableCell class="px-4"><Skeleton class="h-4 w-40" /></TableCell>
                <TableCell v-for="c in 6" :key="c"><Skeleton class="mx-auto h-4 w-16" /></TableCell>
              </TableRow>
            </template>

            <TableRow v-else-if="loadError">
              <TableCell colspan="7" class="py-10 text-center text-sm text-destructive">{{ loadError }}</TableCell>
            </TableRow>

            <TableRow v-else-if="rows.length === 0">
              <TableCell colspan="7" class="p-4 sm:p-6">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon"><Inbox /></EmptyMedia>
                    <EmptyTitle>No forms</EmptyTitle>
                    <EmptyDescription v-if="search || status !== 'all' || linkId !== 'all'">Try another search or filter.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </TableCell>
            </TableRow>

            <TableRow v-for="row in rows" v-else :key="row.id" class="cursor-pointer" @click="openForm(row)">
              <TableCell class="px-4 text-left">
                <div class="flex flex-col">
                  <span class="text-sm font-medium">{{ fullName(row) }}</span>
                  <span class="text-xs text-muted-foreground">{{ row.sex || '—' }}</span>
                </div>
              </TableCell>
              <TableCell class="text-center text-sm whitespace-nowrap">{{ formatDate(row.date_of_birth) }}</TableCell>
              <TableCell class="text-center text-sm">
                <div class="flex flex-col items-center">
                  <span>{{ row.municipality || '—' }}</span>
                  <span v-if="row.barangay" class="text-xs text-muted-foreground">Brgy. {{ row.barangay }}</span>
                </div>
              </TableCell>
              <TableCell class="text-center font-mono text-xs">{{ row.contact_number || '—' }}</TableCell>
              <TableCell class="max-w-48 truncate text-center text-sm" :title="row.registration_links?.label">
                {{ row.registration_links?.label || '—' }}
              </TableCell>
              <TableCell class="text-center text-sm whitespace-nowrap">{{ formatDateTime(row.submitted_at) }}</TableCell>
              <TableCell class="text-center">
                <Badge variant="outline" :class="statusBadge(row.status)">{{ statusLabel(row.status) }}</Badge>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <div v-if="total > 0" class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
        {{ total.toLocaleString() }} form{{ total === 1 ? '' : 's' }} · Page {{ page }} of {{ totalPages }}
      </p>
      <div class="flex justify-center gap-2 sm:justify-end">
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="page <= 1 || isLoading" @click="goToPage(page - 1)">Previous</Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="page >= totalPages || isLoading" @click="goToPage(page + 1)">Next</Button>
      </div>
    </div>
  </div>
</template>
