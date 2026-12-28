<script setup lang="ts">
import { AlertCircle, ArrowLeft, ExternalLink, Loader2, MapPin, Pencil, Trash2 } from '@lucide/vue'
import JobFairMapPreview from '@/components/JobFairMapPreview.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useWellnessServiceDetails } from '@/composables/peso/provincialPeso/useWellnessServiceDetails'
import WellnessServiceFormFields from './WellnessServiceFormFields.vue'
import WellnessServiceBeneficiaries from './WellnessServiceBeneficiaries.vue'

const {
  service,
  totalAvailed,
  availedBars,
  isLoading,
  loadError,
  schedule,
  place,
  pin,
  directionsUrl,
  serviceForm,
  openEdit,
  submitService,
  isDeleteOpen,
  isDeleting,
  confirmDelete,
  goBack,
} = useWellnessServiceDetails()

const { form, title: formTitle, isSaving } = serviceForm
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0 space-y-1">
        <Button variant="ghost" size="sm" class="-ml-2 cursor-pointer" @click="goBack">
          <ArrowLeft class="size-4 shrink-0" />
          Back to Wellness Services
        </Button>
        <Skeleton v-if="isLoading && !service" class="h-8 w-72 max-w-full" />
        <template v-else-if="service">
          <h1 class="text-2xl font-bold tracking-tight break-words sm:text-3xl">{{ service.title }}</h1>
        </template>
      </div>
      <div v-if="service" class="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" class="cursor-pointer" @click="openEdit">
          <Pencil class="size-4 shrink-0" />
          Edit
        </Button>
        <Button variant="destructive" size="sm" class="cursor-pointer" :disabled="isDeleting" @click="isDeleteOpen = true">
          <Trash2 class="size-4 shrink-0" />
          Delete
        </Button>
      </div>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the wellness service</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <template v-if="service">
      <!-- ─── Details and map ─── -->
      <div class="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent>
            <dl class="grid gap-4 text-sm sm:grid-cols-2">
              <div class="sm:col-span-2">
                <dt class="text-xs text-muted-foreground">Categories</dt>
                <dd class="font-medium">{{ service.categories.join(', ') }}</dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-xs text-muted-foreground">Schedule</dt>
                <dd class="font-medium tabular-nums">{{ schedule }}</dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-xs text-muted-foreground">Location</dt>
                <dd class="font-medium break-words">{{ place }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted-foreground">Demonstrators</dt>
                <dd class="font-medium tabular-nums">{{ service.demonstrators.length }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted-foreground">Total Availed</dt>
                <dd class="font-medium tabular-nums">{{ totalAvailed.toLocaleString() }}</dd>
              </div>
              <!-- One segmented bar per line: categories, then male / female -->
              <div v-for="bar in availedBars" :key="bar.title" class="space-y-2 sm:col-span-2">
                <dt class="text-xs text-muted-foreground">{{ bar.title }}</dt>
                <dd class="space-y-2">
                  <div role="img" :aria-label="bar.description" class="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
                    <template v-for="segment in bar.segments" :key="segment.label">
                      <div
                        v-if="segment.count > 0"
                        :class="['h-full rounded-full transition-[flex-grow] duration-300', segment.colorClass]"
                        :style="{ flexGrow: segment.count, flexBasis: 0 }"
                        :title="segment.description"
                      />
                    </template>
                  </div>
                  <ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <li v-for="segment in bar.segments" :key="segment.label" class="flex items-center gap-1.5">
                      <span :class="['size-2.5 shrink-0 rounded-full', segment.colorClass]" aria-hidden="true" />
                      <span class="text-muted-foreground">{{ segment.label }}</span>
                      <span class="font-medium tabular-nums">{{ segment.count.toLocaleString() }}</span>
                    </li>
                  </ul>
                </dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-xs text-muted-foreground">Remarks</dt>
                <dd class="break-words whitespace-pre-line">{{ service.remarks || '—' }}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <figure class="flex flex-col gap-2">
          <JobFairMapPreview v-if="pin" class="h-64 lg:h-full" :latitude="pin.latitude" :longitude="pin.longitude" :label="place" />
          <div
            v-else
            class="flex h-64 flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-muted/20 p-4 text-center lg:h-full"
          >
            <MapPin class="size-5 text-muted-foreground" />
            <p class="text-sm text-muted-foreground">No pin yet. Edit the service to add one.</p>
          </div>
          <figcaption v-if="pin" class="flex items-center justify-between gap-3 text-sm">
            <span class="min-w-0 truncate text-muted-foreground" :title="place">{{ place }}</span>
            <Button as-child variant="outline" size="sm" class="shrink-0">
              <a :href="directionsUrl" target="_blank" rel="noopener noreferrer">
                <ExternalLink class="size-4 shrink-0" />
                Directions
              </a>
            </Button>
          </figcaption>
        </figure>
      </div>

      <!-- ─── Demonstrators ─── -->
      <Card class="gap-0 py-0">
        <CardHeader class="border-b py-4 [.border-b]:pb-4">
          <CardTitle class="text-base">Demonstrators</CardTitle>
        </CardHeader>
        <CardContent class="p-0">
          <p v-if="service.demonstrators.length === 0" class="p-8 text-center text-sm text-muted-foreground">No demonstrators listed.</p>
          <Table class="table-stack" v-else>
            <TableHeader>
              <TableRow>
                <TableHead class="pl-4 text-left">Name</TableHead>
                <TableHead class="text-center">Category</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="demonstrator in service.demonstrators" :key="demonstrator.id">
                <TableCell class="pl-4 text-left font-medium">
                  <span class="flex items-center gap-2">
                    <span class="truncate">{{ demonstrator.full_name }}</span>
                    <Badge v-if="!demonstrator.is_active" variant="outline" class="shrink-0 text-muted-foreground">Inactive</Badge>
                  </span>
                </TableCell>
                <TableCell data-label="Category" class="text-center">{{ demonstrator.category }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <!-- ─── Who availed it ─── -->
      <WellnessServiceBeneficiaries :service-id="service.id" :categories="service.categories" />
    </template>

    <!-- ─── Edit wellness service (a long form, so a Sheet: DESIGN.md 5.1) ─── -->
    <Sheet v-model:open="form.open">
      <SheetContent class="flex h-full flex-col p-0 sm:max-w-lg">
        <SheetHeader class="shrink-0 px-6 pt-6 pb-2">
          <SheetTitle>{{ formTitle }}</SheetTitle>
          <SheetDescription class="sr-only">The service's categories, title, schedule, location and demonstrators.</SheetDescription>
        </SheetHeader>
        <form class="contents" novalidate @submit.prevent="submitService">
          <div class="flex-1 overflow-y-auto px-6 py-4">
            <WellnessServiceFormFields />
          </div>
          <div class="flex shrink-0 justify-end gap-3 border-t border-border px-6 py-4">
            <Button type="button" variant="outline" class="cursor-pointer" :disabled="isSaving" @click="form.open = false">Cancel</Button>
            <Button type="submit" class="cursor-pointer" :disabled="isSaving">
              <Loader2 v-if="isSaving" class="size-4 shrink-0 animate-spin" />
              {{ isSaving ? 'Saving...' : 'Save' }}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>

    <!-- ─── Delete confirmation ─── -->
    <AlertDialog v-model:open="isDeleteOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete "{{ service?.title }}"?</AlertDialogTitle>
          <AlertDialogDescription>The service and its demonstrators will be deleted.</AlertDialogDescription>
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
