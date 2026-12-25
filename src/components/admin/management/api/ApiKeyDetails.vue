<script setup lang="ts">
import { Download, Loader2 } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import ApiPermissionMatrix from './ApiPermissionMatrix.vue'
import { useApiKeyDetails } from '@/composables/admin/useApiKeyDetails'

const {
  details,
  catalog,
  logRows,
  permissions,
  isLoading,
  isSaving,
  notFound,
  isDirty,
  setPermissions,
  resetPermissions,
  savePermissions,
  revoke,
  isDownloading,
  downloadDocs,
} = useApiKeyDetails()
</script>

<template>
  <div class="w-full min-w-0 space-y-6 pb-12">
    <div v-if="isLoading" class="flex flex-col gap-3">
      <Skeleton class="h-9 w-64" />
      <Skeleton class="h-24 w-full" />
      <Skeleton class="h-80 w-full" />
    </div>

    <Empty v-else-if="notFound || !details" class="border">
      <EmptyHeader>
        <EmptyTitle>Key not found</EmptyTitle>
        <EmptyDescription>It may have been removed.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="flex flex-col gap-1">
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ details.name }}</h1>
            <Badge variant="outline" :class="details.badgeClass">{{ details.status }}</Badge>
          </div>
          <p class="font-mono text-sm text-muted-foreground">{{ details.maskedKey }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="details.isEditable"
            variant="outline"
            :disabled="isDownloading || isDirty || !details.permission_count"
            :title="isDirty ? 'Save the endpoints first' : undefined"
            @click="downloadDocs(details.id)"
          >
            <Loader2 v-if="isDownloading" class="size-4 animate-spin" />
            <Download v-else class="size-4" />
            Download docs
          </Button>
          <AlertDialog v-if="!details.revoked_at">
            <AlertDialogTrigger as-child>
              <Button variant="destructive" :disabled="isSaving">Revoke key</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Revoke this key?</AlertDialogTitle>
                <AlertDialogDescription>
                  Every call with it is refused from now on. This can't be undone: the system will need a new key.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction class="bg-destructive text-white hover:bg-destructive/90" @click="revoke">Revoke key</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border bg-card p-4 sm:grid-cols-4">
        <div>
          <span class="text-xs text-muted-foreground">Created</span>
          <p class="text-sm font-medium">{{ details.createdOn }}</p>
        </div>
        <div>
          <span class="text-xs text-muted-foreground">Expires</span>
          <p class="text-sm font-medium">{{ details.expiresOn }}</p>
        </div>
        <div>
          <span class="text-xs text-muted-foreground">Last used</span>
          <p class="text-sm font-medium">{{ details.lastUsed }}</p>
        </div>
        <div>
          <span class="text-xs text-muted-foreground">{{ details.revoked_at ? 'Revoked' : 'Endpoints' }}</span>
          <p class="text-sm font-medium">{{ details.revoked_at ? details.revokedOn : details.permission_count }}</p>
        </div>
      </div>

      <section class="flex flex-col gap-2">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-sm font-semibold">Endpoints</h2>
            <p v-if="!details.isEditable" class="text-xs text-muted-foreground">This key no longer works, so its endpoints can't change.</p>
          </div>
          <div v-if="details.isEditable" class="flex gap-2">
            <Button variant="outline" :disabled="!isDirty || isSaving" @click="resetPermissions">Reset</Button>
            <Button :disabled="!isDirty || isSaving" @click="savePermissions">
              <Loader2 v-if="isSaving" class="size-4 animate-spin" />
              {{ isSaving ? 'Saving...' : 'Save endpoints' }}
            </Button>
          </div>
        </div>
        <ApiPermissionMatrix
          :catalog="catalog"
          :model-value="permissions"
          :disabled="!details.isEditable || isSaving"
          @update:model-value="setPermissions"
        />
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="text-sm font-semibold">Recent calls</h2>
        <Empty v-if="!logRows.length" class="border">
          <EmptyHeader>
            <EmptyTitle>No calls yet</EmptyTitle>
            <EmptyDescription>The last 50 calls made with this key appear here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
        <div v-else class="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead class="text-center">Method</TableHead>
                <TableHead class="text-left">Endpoint</TableHead>
                <TableHead class="text-center">Status</TableHead>
                <TableHead class="text-center">Rows</TableHead>
                <TableHead class="text-center">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="log in logRows" :key="log.id">
                <TableCell class="text-center">
                  <Badge variant="outline" class="font-mono text-[10px]" :class="log.methodClass">{{ log.method }}</Badge>
                </TableCell>
                <TableCell class="max-w-xs truncate text-left font-mono text-xs">{{ log.endpoint }}</TableCell>
                <TableCell class="text-center font-mono text-xs" :class="log.statusClass">{{ log.status }}</TableCell>
                <TableCell class="text-center tabular-nums text-xs">{{ log.row_count ?? '—' }}</TableCell>
                <TableCell class="text-center text-xs text-muted-foreground whitespace-nowrap">{{ log.calledAt }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>
    </template>
  </div>
</template>
