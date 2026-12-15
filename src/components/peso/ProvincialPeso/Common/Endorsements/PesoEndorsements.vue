<script setup lang="ts">
import { AlertCircle, Check, Eye, Loader2, RefreshCw, Search, Undo2, X } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { usePesoEndorsements } from '@/composables/peso/usePesoEndorsements'
import {
  endorsementKindLabel,
  endorsementPurpose,
  endorsementStatusBadgeClass,
  endorsementStatusLabel,
} from '@/helpers/peso/pesoEndorsementHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'

const {
  isMunicipal,
  subtitle,
  rows,
  isLoading,
  loadError,
  load,
  filters,
  hasFilters,
  clearFilters,
  statusOptions,
  kindOptions,
  municipalityOptions,
  pendingCount,
  reviewing,
  review,
  reviewError,
  isReviewing,
  isReviewOpen,
  openReview,
  submitReview,
  remarksMax,
  withdrawing,
  isWithdrawing,
  isWithdrawOpen,
  confirmWithdraw,
  canReview,
  canWithdraw,
  viewSubject,
  getCard,
  getSwipeActions,
} = usePesoEndorsements()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Endorsements</h1>
        <p class="text-sm text-muted-foreground">{{ subtitle }}</p>
      </div>
      <Button variant="outline" size="sm" class="cursor-pointer self-start sm:self-auto" :disabled="isLoading" @click="load">
        <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
        Refresh
      </Button>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the endorsements</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <!-- Search and filters sit above the table -->
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2" :class="isMunicipal ? 'lg:grid-cols-4' : 'lg:grid-cols-5'">
      <div class="relative sm:col-span-2">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="filters.search" placeholder="Search name, program, notes..." class="pr-9 pl-8" aria-label="Search endorsements" />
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
      <SearchSelect v-model="filters.status" :options="statusOptions" class="w-full" aria-label="Filter by status" />
      <SearchSelect v-model="filters.kind" :options="kindOptions" class="w-full" aria-label="Jobseekers or companies" />
      <SearchSelect
        v-if="!isMunicipal"
        v-model="filters.municipality"
        :options="municipalityOptions"
        search-placeholder="Search municipality..."
        class="w-full"
        aria-label="Filter by municipality"
      />
    </div>

    <Card class="gap-0 py-0">
      <CardContent class="p-0">
        <div class="flex items-center justify-between gap-2 border-b px-4 py-3 text-sm">
          <span class="text-muted-foreground">
            {{ rows.length.toLocaleString() }} endorsement{{ rows.length === 1 ? '' : 's' }}<template v-if="pendingCount && filters.status === 'ALL'"> · {{ pendingCount }} pending</template>
          </span>
          <Button v-if="hasFilters" variant="ghost" size="sm" class="h-7 cursor-pointer text-muted-foreground" @click="clearFilters">Clear filters</Button>
        </div>

        <!-- ─── Mobile: swipeable cards ─── -->
        <SwipeCardList
          class="p-3 md:hidden"
          :items="rows"
          :item-key="(row) => row.id"
          :card="getCard"
          :actions="getSwipeActions"
          :loading="isLoading"
          primary-tone="primary"
          hint="Swipe left on an endorsement for actions."
        >
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">
              {{ hasFilters ? 'No endorsements match the filters.' : 'No endorsements yet.' }}
            </p>
          </template>
        </SwipeCardList>

        <!-- ─── Desktop: table ─── -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader class="bg-muted/40">
              <TableRow>
                <TableHead class="text-left">Endorsed</TableHead>
                <TableHead>For</TableHead>
                <TableHead v-if="!isMunicipal">Municipality</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead class="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && rows.length === 0">
                <TableRow v-for="i in 5" :key="i">
                  <TableCell :colspan="isMunicipal ? 5 : 6"><Skeleton class="h-8 w-full" /></TableCell>
                </TableRow>
              </template>

              <TableRow v-else-if="rows.length === 0">
                <TableCell :colspan="isMunicipal ? 5 : 6" class="h-32 text-center text-sm text-muted-foreground">
                  {{ hasFilters ? 'No endorsements match the filters.' : 'No endorsements yet.' }}
                </TableCell>
              </TableRow>

              <template v-else>
              <TableRow v-for="row in rows" :key="row.id" class="align-top">
                <TableCell class="max-w-72 py-3 text-left">
                  <div class="grid gap-0.5">
                    <span class="truncate font-medium">{{ row.subject_name }}</span>
                    <span class="truncate text-xs text-muted-foreground">
                      {{ endorsementKindLabel(row.kind) }}<template v-if="row.subject_detail"> · {{ row.subject_detail }}</template>
                    </span>
                    <span v-if="row.notes" class="line-clamp-2 text-xs text-muted-foreground italic">“{{ row.notes }}”</span>
                  </div>
                </TableCell>
                <TableCell class="py-3 text-sm">{{ endorsementPurpose(row.kind, row.program) }}</TableCell>
                <TableCell v-if="!isMunicipal" class="py-3 text-sm">{{ row.municipality }}</TableCell>
                <TableCell class="py-3 text-sm whitespace-nowrap tabular-nums">
                  {{ formatDisplayDate(row.created_at) }}
                  <span v-if="row.endorsed_by_name" class="block text-xs text-muted-foreground">{{ row.endorsed_by_name }}</span>
                </TableCell>
                <TableCell class="max-w-64 py-3">
                  <Badge variant="outline" :class="endorsementStatusBadgeClass(row.status)">{{ endorsementStatusLabel(row.status) }}</Badge>
                  <span v-if="row.reviewed_at" class="mt-1 block text-xs text-muted-foreground">
                    {{ formatDisplayDate(row.reviewed_at) }}<template v-if="row.reviewed_by_name"> · {{ row.reviewed_by_name }}</template>
                  </span>
                  <span v-if="row.remarks" class="mt-1 block text-xs text-muted-foreground">{{ row.remarks }}</span>
                </TableCell>
                <TableCell class="py-3 text-center">
                  <div class="flex items-center justify-center gap-1">
                    <Button v-if="canReview(row)" size="sm" class="h-8 cursor-pointer" @click="openReview(row, 'accepted')">
                      <Check class="size-4 shrink-0" />
                      Accept
                    </Button>
                    <Button v-if="canReview(row)" variant="outline" size="sm" class="h-8 cursor-pointer" @click="openReview(row, 'returned')">
                      Return
                    </Button>
                    <Button v-if="canWithdraw(row)" variant="ghost" size="sm" class="h-8 cursor-pointer text-muted-foreground" @click="withdrawing = row">
                      <Undo2 class="size-4 shrink-0" />
                      Withdraw
                    </Button>
                    <Button
                      v-if="row.kind === 'applicant' && row.applicant_id"
                      variant="ghost"
                      size="icon"
                      class="size-8 cursor-pointer"
                      title="Open NSRP record"
                      :aria-label="`Open the NSRP record of ${row.subject_name}`"
                      @click="viewSubject(row)"
                    >
                      <Eye class="size-4 shrink-0" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              </template>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <!-- ─── Provincial PESO: accept / return ─── -->
    <Dialog v-model:open="isReviewOpen">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ review.status === 'accepted' ? 'Accept endorsement' : 'Return endorsement' }}</DialogTitle>
          <DialogDescription v-if="reviewing">
            {{ reviewing.subject_name }} · {{ endorsementPurpose(reviewing.kind, reviewing.program) }} · {{ reviewing.municipality }}
          </DialogDescription>
        </DialogHeader>

        <div class="grid gap-4">
          <p v-if="reviewing?.notes" class="rounded-md bg-muted px-3 py-2 text-sm">
            <span class="block text-xs text-muted-foreground">Note from {{ reviewing.municipality }} PESO</span>
            {{ reviewing.notes }}
          </p>
          <p v-if="review.status === 'accepted' && reviewing?.kind === 'establishment'" class="text-sm text-muted-foreground">
            Accepting verifies the company.
          </p>
          <div class="grid gap-2">
            <Label for="endorsement-remarks">{{ review.status === 'returned' ? 'Why is it returned?' : 'Remarks (optional)' }}</Label>
            <Textarea
              id="endorsement-remarks"
              v-model="review.remarks"
              rows="4"
              :maxlength="remarksMax"
              :aria-invalid="!!reviewError"
              :placeholder="review.status === 'returned' ? 'e.g. The applicant is over the age limit for SPES.' : ''"
            />
            <p v-if="reviewError" class="text-sm text-destructive">{{ reviewError }}</p>
          </div>
        </div>

        <DialogFooter class="gap-2">
          <Button variant="outline" class="cursor-pointer" :disabled="isReviewing" @click="isReviewOpen = false">Cancel</Button>
          <Button
            :variant="review.status === 'returned' ? 'destructive' : 'default'"
            class="cursor-pointer"
            :disabled="isReviewing"
            @click="submitReview"
          >
            <Loader2 v-if="isReviewing" class="size-4 shrink-0 animate-spin" />
            {{ isReviewing ? 'Saving...' : review.status === 'accepted' ? 'Accept' : 'Return' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- ─── Municipal PESO: withdraw ─── -->
    <AlertDialog v-model:open="isWithdrawOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Withdraw this endorsement?</AlertDialogTitle>
          <AlertDialogDescription v-if="withdrawing">
            {{ withdrawing.subject_name }} will no longer be endorsed for {{ endorsementPurpose(withdrawing.kind, withdrawing.program) }}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isWithdrawing">Cancel</AlertDialogCancel>
          <Button variant="destructive" class="cursor-pointer" :disabled="isWithdrawing" @click="confirmWithdraw">
            <Loader2 v-if="isWithdrawing" class="size-4 shrink-0 animate-spin" />
            {{ isWithdrawing ? 'Withdrawing...' : 'Withdraw' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
