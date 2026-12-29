<script setup lang="ts">
import { AlertCircle, Check, Eye, Loader2, RefreshCw, Search, Undo2 } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import TablePagination from '@/components/TablePagination.vue'
import { usePesoReferrals } from '@/composables/peso/usePesoReferrals'
import { listedProgram, referralStatusBadgeClass, referralStatusLabel } from '@/helpers/peso/pesoReferralHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'

const {
  rows,
  total,
  page,
  pageSize,
  isLoading,
  loadError,
  load,
  filters,
  tabs,
  showTab,
  emptyText,
  officeLabel,
  getOffice,
  statusOptions,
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
} = usePesoReferrals()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Referrals</h1>
      <Button variant="outline" size="icon" class="max-sm:size-10" aria-label="Refresh" title="Refresh" :disabled="isLoading" @click="load">
        <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
      </Button>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the referrals</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div class="flex rounded-lg border bg-muted/40 p-1 sm:inline-flex" role="tablist" aria-label="Referrals">
        <button
          v-for="tab in tabs"
          :key="tab.view"
          type="button"
          role="tab"
          :aria-selected="filters.view === tab.view"
          class="min-h-10 flex-1 rounded-md px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8 sm:flex-none"
          :class="filters.view === tab.view ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
          @click="showTab(tab.view)"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="relative flex-1">
        <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="filters.search" type="search" placeholder="Search name or program" class="pl-9" aria-label="Search referrals" />
      </div>
      <SearchSelect v-model="filters.status" :options="statusOptions" class="w-full sm:w-44" aria-label="Filter by status" />
    </div>

    <!-- ─── Phones and tablets: swipeable cards ─── -->
    <SwipeCardList
      class="xl:hidden"
      :items="rows"
      :item-key="(row) => row.id"
      :card="getCard"
      :actions="getSwipeActions"
      :loading="isLoading && rows.length === 0"
      primary-tone="primary"
      hint="Swipe left on a referral for actions."
    >
      <template #empty>
        <p class="py-8 text-center text-sm text-muted-foreground">{{ emptyText }}</p>
      </template>
    </SwipeCardList>

    <!-- ─── Desktop: table ─── -->
    <div class="hidden rounded-lg border xl:block">
      <Table>
        <TableHeader class="bg-muted/40">
          <TableRow>
            <TableHead class="text-left">Jobseeker</TableHead>
            <TableHead>Program</TableHead>
            <TableHead>{{ officeLabel }}</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="isLoading && rows.length === 0">
            <TableRow v-for="i in 5" :key="i">
              <TableCell colspan="6"><Skeleton class="h-8 w-full" /></TableCell>
            </TableRow>
          </template>
          <TableRow v-else-if="rows.length === 0">
            <TableCell colspan="6" class="h-32 text-sm text-muted-foreground">{{ emptyText }}</TableCell>
          </TableRow>
          <TableRow v-for="row in rows" v-else :key="row.id">
            <TableCell class="max-w-72 py-3 text-left whitespace-normal">
              <span class="block font-medium">{{ row.subject_name }}</span>
              <span v-if="row.home_town" class="block text-xs text-muted-foreground">{{ row.home_town }}</span>
              <span v-if="row.notes" class="mt-1 line-clamp-2 text-xs text-muted-foreground italic">“{{ row.notes }}”</span>
            </TableCell>
            <TableCell>{{ row.program }}</TableCell>
            <TableCell>{{ getOffice(row) }}</TableCell>
            <TableCell class="tabular-nums">
              {{ formatDisplayDate(row.created_at) }}
              <span v-if="row.endorsed_by_name" class="block text-xs text-muted-foreground">{{ row.endorsed_by_name }}</span>
            </TableCell>
            <TableCell class="max-w-64 whitespace-normal">
              <Badge variant="outline" :class="referralStatusBadgeClass(row.status)">{{ referralStatusLabel(row.status) }}</Badge>
              <span v-if="row.reviewed_at" class="mt-1 block text-xs text-muted-foreground">
                {{ [formatDisplayDate(row.reviewed_at), row.reviewed_by_name].filter(Boolean).join(' · ') }}
              </span>
              <span v-if="row.remarks" class="mt-1 block text-xs text-muted-foreground">{{ row.remarks }}</span>
            </TableCell>
            <TableCell>
              <div class="flex items-center justify-center gap-1">
                <template v-if="canReview(row)">
                  <Button size="sm" @click="openReview(row, 'accepted')">
                    <Check class="size-4 shrink-0" />
                    Accept
                  </Button>
                  <Button variant="outline" size="sm" @click="openReview(row, 'returned')">Return</Button>
                </template>
                <Button v-if="canWithdraw(row)" variant="ghost" size="sm" class="text-muted-foreground" @click="withdrawing = row">
                  <Undo2 class="size-4 shrink-0" />
                  Withdraw
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  class="size-8"
                  title="Open record"
                  :aria-label="`Open the record of ${row.subject_name}`"
                  @click="viewSubject(row)"
                >
                  <Eye class="size-4 shrink-0" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <TablePagination v-if="total" v-model:page="page" :page-size="pageSize" :total="total" noun="referrals" class="border-t-0 px-0" />

    <!-- ─── Accept / return ─── -->
    <Dialog v-model:open="isReviewOpen">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ review.status === 'accepted' ? 'Accept referral' : 'Return referral' }}</DialogTitle>
          <DialogDescription v-if="reviewing">
            {{ reviewing.subject_name }} · {{ reviewing.program }} · {{ reviewing.from_office }}
          </DialogDescription>
        </DialogHeader>

        <div class="grid gap-4">
          <p v-if="reviewing?.notes" class="rounded-md bg-muted px-3 py-2 text-sm">{{ reviewing.notes }}</p>
          <p v-if="review.status === 'accepted' && reviewing && listedProgram(reviewing.program)" class="text-sm text-muted-foreground">
            Adds them to your {{ listedProgram(reviewing.program) }} applicants.
          </p>
          <div class="grid gap-2">
            <Label for="referral-remarks">{{ review.status === 'returned' ? 'Why is it returned?' : 'Remarks (optional)' }}</Label>
            <Textarea id="referral-remarks" v-model="review.remarks" rows="4" :maxlength="remarksMax" :aria-invalid="!!reviewError" />
            <p v-if="reviewError" class="text-sm text-destructive">{{ reviewError }}</p>
          </div>
        </div>

        <DialogFooter class="gap-2">
          <Button variant="outline" :disabled="isReviewing" @click="isReviewOpen = false">Cancel</Button>
          <Button :variant="review.status === 'returned' ? 'destructive' : 'default'" :disabled="isReviewing" @click="submitReview">
            <Loader2 v-if="isReviewing" class="size-4 shrink-0 animate-spin" />
            {{ isReviewing ? 'Saving...' : review.status === 'accepted' ? 'Accept' : 'Return' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- ─── Withdraw ─── -->
    <AlertDialog v-model:open="isWithdrawOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Withdraw this referral?</AlertDialogTitle>
          <AlertDialogDescription v-if="withdrawing">
            {{ withdrawing.subject_name }} · {{ withdrawing.program }} · {{ withdrawing.to_office }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel :disabled="isWithdrawing">Cancel</AlertDialogCancel>
          <Button variant="destructive" :disabled="isWithdrawing" @click="confirmWithdraw">
            <Loader2 v-if="isWithdrawing" class="size-4 shrink-0 animate-spin" />
            {{ isWithdrawing ? 'Withdrawing...' : 'Withdraw' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
