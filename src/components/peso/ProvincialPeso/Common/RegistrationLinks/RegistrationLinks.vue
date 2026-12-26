<script setup lang="ts">
import { Copy, ExternalLink, Inbox, Link2, Loader2, Plus, Power, PowerOff, RefreshCw } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useRegistrationLinks } from '@/composables/peso/useRegistrationLinks'
import type { LinkKind } from '@/types/peso/companyLink'

// Links for jobseekers (Entry of Applicants) or companies (Registered Companies), set by the route
const props = withDefaults(defineProps<{ kind?: LinkKind }>(), { kind: 'jobseeker' })
const isCompany = props.kind === 'company'

const {
  links,
  total,
  page,
  totalPages,
  isLoading,
  loadError,
  loadPage,
  goToPage,
  newLabel,
  newClosesOn,
  minClosingDate,
  isCreating,
  createLink,
  busyLinkId,
  copyLink,
  openLink,
  setActive,
  viewForms,
  isLinkOpen,
  linkStateLabel,
  linkClosingLabel,
} = useRegistrationLinks(props.kind)
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ isCompany ? 'Company Links' : 'Registration Links' }}</h1>
        <p v-if="isCompany" class="text-sm text-muted-foreground">
          Companies choose: send the form only, which waits here until you accept it, or create an account.
        </p>
        <p v-else class="text-sm text-muted-foreground">
          Jobseekers without an account register through a link. Their forms wait here until you accept them into
          the registry.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" class="cursor-pointer" @click="viewForms()">
          <Inbox class="size-4 shrink-0" />
          Submitted Forms
        </Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="isLoading" @click="loadPage()">
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          {{ isLoading ? 'Refreshing...' : 'Refresh' }}
        </Button>
      </div>
    </div>

    <!-- New link -->
    <Card class="gap-4">
      <CardHeader>
        <CardTitle class="text-base">New Link</CardTitle>
      </CardHeader>
      <CardContent>
        <form class="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end" @submit.prevent="createLink">
          <div class="grid gap-1.5">
            <Label for="link-label">Name</Label>
            <Input id="link-label" v-model="newLabel" maxlength="120" :placeholder="isCompany ? 'e.g. Business permit renewal' : 'e.g. Barangay Poblacion job caravan'" />
          </div>
          <div class="grid gap-1.5">
            <Label for="link-closes">Closes on (optional)</Label>
            <Input id="link-closes" v-model="newClosesOn" type="date" :min="minClosingDate" />
          </div>
          <Button type="submit" class="cursor-pointer" :disabled="isCreating">
            <Loader2 v-if="isCreating" class="size-4 shrink-0 animate-spin" />
            <Plus v-else class="size-4 shrink-0" />
            Create Link
          </Button>
        </form>
      </CardContent>
    </Card>

    <!-- The office's links -->
    <Card class="gap-0 py-0">
      <CardContent class="p-0">
        <Table>
          <TableHeader>
            <TableRow class="bg-muted/40 hover:bg-muted/40">
              <TableHead class="min-w-56 px-4 text-left">Link</TableHead>
              <TableHead class="text-center">Status</TableHead>
              <TableHead class="text-center">For Review</TableHead>
              <TableHead class="text-center">Total Forms</TableHead>
              <TableHead v-if="isCompany" class="text-center">Accounts</TableHead>
              <TableHead class="text-center">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="isLoading && links.length === 0">
              <TableRow v-for="n in 4" :key="n">
                <TableCell class="px-4 text-left"><Skeleton class="h-4 w-48" /></TableCell>
                <TableCell v-for="c in isCompany ? 4 : 3" :key="c"><Skeleton class="mx-auto h-4 w-12" /></TableCell>
                <TableCell><Skeleton class="mx-auto h-8 w-40" /></TableCell>
              </TableRow>
            </template>

            <TableRow v-else-if="loadError">
              <TableCell :colspan="isCompany ? 6 : 5" class="py-10 text-center text-sm text-destructive">{{ loadError }}</TableCell>
            </TableRow>

            <TableRow v-else-if="links.length === 0">
              <TableCell :colspan="isCompany ? 6 : 5" class="p-4 sm:p-6">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon"><Link2 /></EmptyMedia>
                    <EmptyTitle>No links yet</EmptyTitle>
                    <EmptyDescription>Create one above, then share it by text or chat.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </TableCell>
            </TableRow>

            <TableRow v-for="link in links" v-else :key="link.id">
              <TableCell class="px-4 text-left">
                <div class="flex flex-col">
                  <span class="text-sm font-medium">{{ link.label }}</span>
                  <span class="text-xs text-muted-foreground">{{ linkClosingLabel(link.closes_at) }}</span>
                </div>
              </TableCell>
              <TableCell class="text-center">
                <Badge
                  variant="outline"
                  :class="isLinkOpen(link) ? 'border-success/30 bg-success/10 text-success' : 'text-muted-foreground'"
                >
                  {{ linkStateLabel(link) }}
                </Badge>
              </TableCell>
              <TableCell class="text-center">
                <Button
                  v-if="link.pending_count > 0"
                  variant="link"
                  size="sm"
                  class="h-auto cursor-pointer p-0 font-semibold tabular-nums"
                  @click="viewForms(link)"
                >
                  {{ link.pending_count.toLocaleString() }}
                </Button>
                <span v-else class="text-sm tabular-nums text-muted-foreground">0</span>
              </TableCell>
              <TableCell class="text-center text-sm tabular-nums">{{ link.submission_count.toLocaleString() }}</TableCell>
              <TableCell v-if="isCompany" class="text-center text-sm tabular-nums">{{ (link.account_count ?? 0).toLocaleString() }}</TableCell>
              <TableCell>
                <div class="flex items-center justify-center gap-1">
                  <Button variant="ghost" size="icon-sm" class="cursor-pointer" aria-label="Copy link" title="Copy link" @click="copyLink(link)">
                    <Copy class="size-4 shrink-0" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" class="cursor-pointer" aria-label="Open link" title="Open link" @click="openLink(link)">
                    <ExternalLink class="size-4 shrink-0" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" class="cursor-pointer" aria-label="View forms" title="View forms" @click="viewForms(link)">
                    <Inbox class="size-4 shrink-0" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    class="cursor-pointer"
                    :disabled="busyLinkId === link.id"
                    :aria-label="link.is_active ? 'Turn off' : 'Turn on'"
                    :title="link.is_active ? 'Turn off' : 'Turn on'"
                    @click="setActive(link, !link.is_active)"
                  >
                    <Loader2 v-if="busyLinkId === link.id" class="size-4 shrink-0 animate-spin" />
                    <PowerOff v-else-if="link.is_active" class="size-4 shrink-0 text-destructive" />
                    <Power v-else class="size-4 shrink-0 text-success" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <div v-if="total > 0" class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
        {{ total.toLocaleString() }} link{{ total === 1 ? '' : 's' }} · Page {{ page }} of {{ totalPages }}
      </p>
      <div class="flex justify-center gap-2 sm:justify-end">
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="page <= 1 || isLoading" @click="goToPage(page - 1)">Previous</Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="page >= totalPages || isLoading" @click="goToPage(page + 1)">Next</Button>
      </div>
    </div>
  </div>
</template>
