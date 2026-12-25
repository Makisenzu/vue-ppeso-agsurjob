<script setup lang="ts">
import { AlertCircle, Eye, RefreshCw, Search, UserPlus, X } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import TablePagination from '@/components/TablePagination.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useUserAccounts } from '@/composables/admin/useUserAccounts'
import { getStatusBadgeClass } from '@/helpers/admin/systemDirectoryHelper'
import { formatDate, formatRoleLabel, getRoleBadgeClass } from '@/helpers/admin/userAccountsHelper'

const {
  pageSize,
  roleOptions,
  statusOptions,
  sortOptions,
  profiles,
  totalCount,
  isLoading,
  errorMessage,
  filters,
  page,
  hasFilters,
  clearFilters,
  refresh,
  viewAccount,
  accountName,
  getCard,
  getSwipeActions,
} = useUserAccounts()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Accounts</h1>
      <div class="flex flex-wrap gap-2 self-start sm:self-auto">
        <Button size="sm" class="cursor-pointer" as-child>
          <AppLink :to="{ name: 'account-new' }">
            <UserPlus class="size-4 shrink-0" />
            New Account
          </AppLink>
        </Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="isLoading" @click="refresh">
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          Refresh
        </Button>
      </div>
    </div>

    <Alert v-if="errorMessage" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the accounts</AlertTitle>
      <AlertDescription>{{ errorMessage }}</AlertDescription>
    </Alert>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div class="relative sm:col-span-2">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="filters.search" placeholder="Search name..." class="pr-9 pl-8" aria-label="Search accounts" />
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
      <SearchSelect v-model="filters.role" :options="roleOptions" class="w-full" aria-label="Filter by role" />
      <SearchSelect v-model="filters.status" :options="statusOptions" class="w-full" aria-label="Filter by status" />
      <SearchSelect v-model="filters.sort" :options="sortOptions" class="w-full" aria-label="Sort accounts" />
    </div>

    <Card class="gap-0 py-0">
      <CardContent class="p-0">
        <div class="flex items-center justify-between gap-2 border-b px-4 py-3 text-sm">
          <span class="text-muted-foreground">{{ totalCount.toLocaleString() }} account{{ totalCount === 1 ? '' : 's' }}</span>
          <Button v-if="hasFilters" variant="ghost" size="sm" class="h-7 cursor-pointer text-muted-foreground" @click="clearFilters">Clear filters</Button>
        </div>

        <!-- Mobile: cards -->
        <SwipeCardList
          class="p-3 md:hidden"
          :items="profiles"
          :item-key="(account) => account.id"
          :card="getCard"
          :actions="getSwipeActions"
          :loading="isLoading"
          primary-tone="primary"
          hint="Swipe left on an account to view it."
        >
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">{{ hasFilters ? 'No accounts match the filters.' : 'No accounts yet.' }}</p>
          </template>
        </SwipeCardList>

        <!-- Desktop: table -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader class="bg-muted/40">
              <TableRow>
                <TableHead class="text-left">Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>City / Municipality</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && profiles.length === 0">
                <TableRow v-for="i in 5" :key="i">
                  <TableCell colspan="7"><Skeleton class="h-8 w-full" /></TableCell>
                </TableRow>
              </template>

              <TableRow v-else-if="profiles.length === 0">
                <TableCell colspan="7" class="h-32 text-center text-sm text-muted-foreground">
                  {{ hasFilters ? 'No accounts match the filters.' : 'No accounts yet.' }}
                </TableCell>
              </TableRow>

              <template v-else>
                <TableRow v-for="account in profiles" :key="account.id">
                  <TableCell class="max-w-72 py-3 text-left">
                    <div class="grid gap-0.5">
                      <span class="truncate font-medium">{{ accountName(account) }}</span>
                      <span v-if="account.email" class="truncate text-xs text-muted-foreground">{{ account.email }}</span>
                    </div>
                  </TableCell>
                  <TableCell class="py-3 text-sm">{{ account.username || '—' }}</TableCell>
                  <TableCell class="py-3">
                    <Badge variant="outline" :class="getRoleBadgeClass(account.role)">{{ formatRoleLabel(account.role) }}</Badge>
                  </TableCell>
                  <TableCell class="py-3">
                    <Badge variant="outline" :class="['capitalize', getStatusBadgeClass(account.status)]">{{ account.status || 'Unknown' }}</Badge>
                  </TableCell>
                  <TableCell class="py-3 text-sm">{{ account.geographic || '—' }}</TableCell>
                  <TableCell class="py-3 text-sm tabular-nums">{{ formatDate(account.created_at) }}</TableCell>
                  <TableCell class="py-3">
                    <Button variant="outline" size="sm" class="h-8 cursor-pointer" @click="viewAccount(account)">
                      <Eye class="size-4 shrink-0" />
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              </template>
            </TableBody>
          </Table>
        </div>

        <TablePagination v-model:page="page" :page-size="pageSize" :total="totalCount" noun="accounts" />
      </CardContent>
    </Card>
  </div>
</template>
