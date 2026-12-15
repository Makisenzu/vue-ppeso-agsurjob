<script setup lang="ts">
import { BookOpen, Plus } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useApiKeys } from '@/composables/admin/useApiKeys'

const { keyRows, isLoading } = useApiKeys()
</script>

<template>
  <div class="w-full min-w-0 space-y-6 p-2">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-col gap-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">API Keys</h1>
        <p class="text-sm text-muted-foreground">One key for each system that uses portal data.</p>
      </div>
      <div class="flex gap-2">
        <Button variant="outline" as-child>
          <AppLink :to="{ name: 'admin-api-docs' }">
            <BookOpen class="size-4" />
            Documentation
          </AppLink>
        </Button>
        <Button as-child>
          <AppLink :to="{ name: 'admin-api-new' }">
            <Plus class="size-4" />
            New API key
          </AppLink>
        </Button>
      </div>
    </div>

    <div v-if="isLoading" class="flex flex-col gap-2">
      <Skeleton v-for="n in 4" :key="n" class="h-12 w-full" />
    </div>

    <Empty v-else-if="!keyRows.length" class="border">
      <EmptyHeader>
        <EmptyTitle>No API keys</EmptyTitle>
        <EmptyDescription>Create a key for each system that needs portal data.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button as-child>
          <AppLink :to="{ name: 'admin-api-new' }">
            <Plus class="size-4" />
            New API key
          </AppLink>
        </Button>
      </EmptyContent>
    </Empty>

    <div v-else class="rounded-md border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead class="text-left">Name</TableHead>
            <TableHead class="text-center">Key</TableHead>
            <TableHead class="text-center">Status</TableHead>
            <TableHead class="text-center">Endpoints</TableHead>
            <TableHead class="text-center">Last used</TableHead>
            <TableHead class="text-center">Expires</TableHead>
            <TableHead class="text-center">Created</TableHead>
            <TableHead class="text-center">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="row in keyRows" :key="row.id">
            <TableCell class="text-left font-medium">{{ row.name }}</TableCell>
            <TableCell class="text-center font-mono text-xs">{{ row.maskedKey }}</TableCell>
            <TableCell class="text-center">
              <Badge variant="outline" :class="row.badgeClass">{{ row.status }}</Badge>
            </TableCell>
            <TableCell class="text-center tabular-nums">{{ row.permission_count }}</TableCell>
            <TableCell class="text-center text-xs text-muted-foreground whitespace-nowrap">{{ row.lastUsed }}</TableCell>
            <TableCell class="text-center text-xs text-muted-foreground whitespace-nowrap">{{ row.expiresOn }}</TableCell>
            <TableCell class="text-center text-xs text-muted-foreground whitespace-nowrap">{{ row.createdOn }}</TableCell>
            <TableCell class="text-center">
              <Button variant="outline" size="sm" as-child>
                <AppLink :to="{ name: 'admin-api-key', params: { id: row.id } }">Manage</AppLink>
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>
