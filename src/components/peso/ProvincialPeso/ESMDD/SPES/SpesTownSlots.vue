<script setup lang="ts">
import { ArrowLeft, Loader2, RefreshCw, Ticket } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import SearchSelect from '@/components/SearchSelect.vue'
import { useSpesTownSlotGrants } from '@/composables/peso/provincialPeso/useSpesTownSlotGrants'

const {
  selectedYear,
  yearOptions,
  rows,
  totals,
  isLoading,
  errorMessage,
  reload,
  onYearChange,
  remainingOf,
  grantRow,
  grantedInput,
  remarksInput,
  isSaving,
  isGrantOpen,
  openGrant,
  saveGrant,
  goBack,
} = useSpesTownSlotGrants()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div class="max-w-2xl space-y-1">
        <Button variant="ghost" size="sm" class="-ml-2 cursor-pointer" @click="goBack">
          <ArrowLeft class="size-4 shrink-0" />
          SPES
        </Button>
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Town SPES Slots</h1>
        <p class="text-sm text-muted-foreground">
          Each Municipal PESO sets its own slots. Grant more when approved.
        </p>
      </div>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchSelect
          :model-value="String(selectedYear)"
          @update:model-value="onYearChange"
          :options="yearOptions"
          placeholder="SPES year"
          class="w-full sm:w-36"
          aria-label="SPES year"
        />
        <Button variant="outline" class="cursor-pointer" :disabled="isLoading" @click="reload">
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          Refresh
        </Button>
      </div>
    </div>

    <!-- Summary -->
    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card>
        <CardHeader>
          <CardDescription>Towns' Own Slots</CardDescription>
          <CardTitle class="text-3xl font-semibold tabular-nums">{{ totals.own }}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>Granted by PPESO</CardDescription>
          <CardTitle class="text-3xl font-semibold tabular-nums">{{ totals.granted }}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>Total Slots</CardDescription>
          <CardTitle class="text-3xl font-semibold tabular-nums">{{ totals.total }}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>Used · SPES {{ selectedYear }}</CardDescription>
          <CardTitle class="text-3xl font-semibold tabular-nums">{{ totals.used }}</CardTitle>
        </CardHeader>
      </Card>
    </div>

    <Alert v-if="errorMessage" variant="destructive">
      <AlertTitle>Could not load the slots</AlertTitle>
      <AlertDescription>{{ errorMessage }}</AlertDescription>
    </Alert>

    <Card>
      <CardHeader>
        <CardTitle class="text-base">SPES {{ selectedYear }} Slots per Town</CardTitle>
        <CardDescription>Used = active and completed appointments.</CardDescription>
      </CardHeader>
      <CardContent>
        <div class="overflow-x-auto rounded-md border">
          <Table class="table-stack">
            <TableHeader>
              <TableRow>
                <TableHead class="text-left">Municipality</TableHead>
                <TableHead class="text-center">Own</TableHead>
                <TableHead class="text-center">Granted</TableHead>
                <TableHead class="text-center">Total</TableHead>
                <TableHead class="text-center">Used</TableHead>
                <TableHead class="text-center">Remaining</TableHead>
                <TableHead class="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && !rows.length">
                <TableRow v-for="n in 4" :key="n">
                  <TableCell v-for="c in 7" :key="c"><Skeleton class="h-4 w-full" /></TableCell>
                </TableRow>
              </template>
              <template v-else>
              <TableRow v-for="row in rows" :key="row.municipality">
                <TableCell class="text-left font-medium">{{ row.municipality }}</TableCell>
                <TableCell data-label="Own" class="text-center tabular-nums">{{ row.own_slots }}</TableCell>
                <TableCell data-label="Granted" class="text-center tabular-nums">{{ row.granted_slots }}</TableCell>
                <TableCell data-label="Total" class="text-center tabular-nums font-medium">{{ row.total_slots }}</TableCell>
                <TableCell data-label="Used" class="text-center tabular-nums">{{ row.used_slots }}</TableCell>
                <TableCell data-label="Remaining"
                  :class="['text-center tabular-nums', remainingOf(row) === 0 && row.total_slots > 0 && 'text-destructive font-medium']"
                >
                  {{ remainingOf(row) }}
                </TableCell>
                <TableCell data-label="Actions" class="text-center">
                  <Button size="sm" variant="outline" class="cursor-pointer" @click="openGrant(row)">Grant Slots</Button>
                </TableCell>
              </TableRow>
              </template>
              <TableRow v-if="!isLoading && !rows.length">
                <TableCell colspan="7">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon"><Ticket /></EmptyMedia>
                      <EmptyTitle>No Municipal PESO yet</EmptyTitle>
                      <EmptyDescription>No Municipal PESO accounts yet.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  </div>

  <!-- ─── GRANT SLOTS SIDE SHEET (one town) ─── -->
  <Sheet v-model:open="isGrantOpen">
    <SheetContent class="flex h-full flex-col p-0 sm:max-w-md">
      <SheetHeader class="shrink-0 px-6 pt-6 pb-2">
        <SheetTitle>Grant SPES Slots</SheetTitle>
        <SheetDescription v-if="grantRow">{{ grantRow.municipality }} · SPES {{ selectedYear }}</SheetDescription>
      </SheetHeader>

      <form class="contents" @submit.prevent="saveGrant">
        <div class="grid flex-1 grid-cols-1 content-start gap-5 overflow-y-auto px-6 py-4">
          <p v-if="grantRow" class="text-sm text-muted-foreground">
            {{ grantRow.municipality }} has {{ grantRow.own_slots }} slot{{ grantRow.own_slots === 1 ? '' : 's' }} of its own
            and has used {{ grantRow.used_slots }}.
          </p>
          <div class="grid gap-2">
            <Label for="spes-granted-slots">Granted slots</Label>
            <Input id="spes-granted-slots" v-model.number="grantedInput" type="number" min="0" step="1" inputmode="numeric" />
          </div>
          <div class="grid gap-2">
            <Label for="spes-grant-remarks">Remarks</Label>
            <Textarea id="spes-grant-remarks" v-model="remarksInput" rows="3" maxlength="500" placeholder="e.g. Approved by the department head" />
          </div>
        </div>

        <SheetFooter class="shrink-0 border-t px-6 py-4">
          <Button type="button" variant="outline" class="cursor-pointer" :disabled="isSaving" @click="isGrantOpen = false">
            Cancel
          </Button>
          <Button type="submit" class="cursor-pointer" :disabled="isSaving">
            <Loader2 v-if="isSaving" class="size-4 shrink-0 animate-spin" />
            Save
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
