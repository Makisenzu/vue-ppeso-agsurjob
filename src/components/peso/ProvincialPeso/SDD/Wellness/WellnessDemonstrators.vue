<script setup lang="ts">
import { AlertCircle, ArrowLeft, CheckIcon, ChevronsUpDownIcon, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, X } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Combobox,
  ComboboxAnchor,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
  ComboboxViewport,
} from '@/components/ui/combobox'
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
import { useWellnessDemonstrators } from '@/composables/peso/provincialPeso/useWellnessDemonstrators'

const {
  demonstrators,
  rows,
  isLoading,
  loadError,
  reload,
  filters,
  categoryOptions,
  categoryFilterOptions,
  statusFilterOptions,
  hasFilters,
  clearFilters,
  categoryClass,
  form,
  formTitle,
  isSaving,
  categoryModel,
  applicantSearchTerm,
  applicantResults,
  isSearchingApplicants,
  applicantSearchMinLength,
  selectedApplicant,
  takenApplicantIds,
  pickApplicant,
  applicantName,
  applicantHint,
  openCreate,
  openEdit,
  submit,
  toggleActive,
  pendingDelete,
  isDeleteOpen,
  isDeleting,
  requestDelete,
  confirmDelete,
  getCard,
  getSwipeActions,
  goBack,
} = useWellnessDemonstrators()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <Button variant="ghost" size="sm" class="-ml-2 cursor-pointer" @click="goBack">
          <ArrowLeft class="size-4 shrink-0" />
          Wellness Services
        </Button>
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Demonstrators</h1>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="isLoading" @click="reload">
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          Refresh
        </Button>
        <Button size="sm" class="cursor-pointer" @click="openCreate">
          <Plus class="size-4 shrink-0" />
          Add Demonstrator
        </Button>
      </div>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the demonstrators</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <Card class="gap-0 py-0">
      <CardHeader class="gap-3 border-b py-4 [.border-b]:pb-4">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div class="relative sm:col-span-2">
            <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input v-model="filters.search" placeholder="Search name or contact..." class="pr-9 pl-8" aria-label="Search demonstrators" />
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
          <SearchSelect v-model="filters.category" :options="categoryFilterOptions" class="w-full" aria-label="Filter by category" />
          <SearchSelect v-model="filters.status" :options="statusFilterOptions" class="w-full" aria-label="Filter by status" />
        </div>
      </CardHeader>

      <CardContent class="grid gap-0 p-0">
        <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
        <SwipeCardList
          class="m-4 md:hidden"
          :items="rows"
          :item-key="(demonstrator) => demonstrator.id"
          :card="getCard"
          :actions="getSwipeActions"
          :loading="isLoading && demonstrators.length === 0"
        >
          <template #empty>
            <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">
              {{ hasFilters ? 'No demonstrators match your search.' : 'No demonstrators yet.' }}
            </p>
          </template>
        </SwipeCardList>

        <!-- Desktop: table -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead class="text-center">Category</TableHead>
                <TableHead class="text-center">Contact Number</TableHead>
                <TableHead class="text-center">Services</TableHead>
                <TableHead class="text-center">Active</TableHead>
                <TableHead class="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && demonstrators.length === 0">
                <TableRow v-for="i in 3" :key="i">
                  <TableCell v-for="col in 6" :key="col"><Skeleton class="h-4 w-full" /></TableCell>
                </TableRow>
              </template>
              <template v-else-if="rows.length">
                <TableRow v-for="demonstrator in rows" :key="demonstrator.id">
                  <TableCell class="font-medium">
                    <span class="block max-w-[260px] truncate" :title="demonstrator.full_name">{{ demonstrator.full_name }}</span>
                  </TableCell>
                  <TableCell class="text-center">
                    <Badge variant="outline" :class="categoryClass(demonstrator)">{{ demonstrator.category }}</Badge>
                  </TableCell>
                  <TableCell class="text-center whitespace-nowrap tabular-nums">{{ demonstrator.contact_number || '—' }}</TableCell>
                  <TableCell class="text-center tabular-nums">{{ demonstrator.service_count }}</TableCell>
                  <TableCell class="text-center">
                    <div class="flex justify-center">
                      <Switch
                        :model-value="demonstrator.is_active"
                        :aria-label="`${demonstrator.full_name} is active`"
                        @update:model-value="toggleActive(demonstrator)"
                      />
                    </div>
                  </TableCell>
                  <TableCell class="text-center">
                    <div class="flex items-center justify-center gap-1">
                      <Button variant="ghost" size="icon" class="size-8 cursor-pointer" title="Edit" aria-label="Edit" @click="openEdit(demonstrator)">
                        <Pencil class="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        class="size-8 cursor-pointer text-destructive hover:text-destructive"
                        title="Delete"
                        aria-label="Delete"
                        @click="requestDelete(demonstrator)"
                      >
                        <Trash2 class="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              </template>
              <TableRow v-else>
                <TableCell :colspan="6" class="h-24 text-center text-muted-foreground">
                  <template v-if="hasFilters">
                    No demonstrators match your search.
                    <Button variant="link" size="sm" class="cursor-pointer" @click="clearFilters">Clear filters</Button>
                  </template>
                  <template v-else>
                    No demonstrators yet.
                    <Button variant="link" size="sm" class="cursor-pointer" @click="openCreate">Add the first one</Button>
                  </template>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <!-- ─── Add / edit demonstrator (a short form, so a Dialog) ─── -->
    <Dialog v-model:open="form.open">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{{ formTitle }}</DialogTitle>
          <DialogDescription>Pick them from the Entry of Applicants (they must have an NSRP), then give their category.</DialogDescription>
        </DialogHeader>
        <form class="space-y-4" novalidate @submit.prevent="submit">
          <!-- Applicant: from the Entry of Applicants; fixed once linked -->
          <div v-if="form.lockApplicant" class="space-y-1">
            <p class="text-xs text-muted-foreground">Applicant</p>
            <p class="text-sm font-medium">{{ form.values.applicantName }}</p>
          </div>
          <div v-else class="space-y-2">
            <Label for="demonstrator-applicant">Applicant</Label>
            <Combobox
              :model-value="selectedApplicant"
              v-model:search-term="applicantSearchTerm"
              :ignore-filter="true"
              by="id"
              @update:model-value="pickApplicant"
            >
              <ComboboxAnchor as-child>
                <ComboboxTrigger as-child>
                  <Button
                    id="demonstrator-applicant"
                    type="button"
                    variant="outline"
                    class="w-full justify-between overflow-hidden font-normal"
                    :disabled="isSaving"
                    :aria-invalid="!!form.errors.applicantId"
                  >
                    <span class="min-w-0 flex-1 truncate text-left">
                      <template v-if="selectedApplicant">{{ applicantName(selectedApplicant) }}</template>
                      <template v-else-if="form.values.applicantName">{{ form.values.applicantName }}</template>
                      <span v-else class="text-muted-foreground">Search the Entry of Applicants...</span>
                    </span>
                    <ChevronsUpDownIcon class="size-4 shrink-0 opacity-50" />
                  </Button>
                </ComboboxTrigger>
              </ComboboxAnchor>

              <ComboboxList>
                <ComboboxInput
                  placeholder="Type a first name or surname..."
                  @input="applicantSearchTerm = ($event.target as HTMLInputElement).value"
                />
                <ComboboxViewport>
                  <div v-if="isSearchingApplicants" class="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                    <Loader2 class="size-4 animate-spin" />
                    Searching...
                  </div>
                  <ComboboxEmpty v-else>
                    {{
                      applicantSearchTerm.trim().length < applicantSearchMinLength
                        ? `Type at least ${applicantSearchMinLength} letters.`
                        : 'No applicant found. Register them in the Entry of Applicants first.'
                    }}
                  </ComboboxEmpty>
                  <ComboboxGroup>
                    <ComboboxItem
                      v-for="applicant in applicantResults"
                      :key="applicant.id"
                      :value="applicant"
                      :disabled="takenApplicantIds.has(applicant.id)"
                    >
                      <span class="min-w-0 flex-1 truncate">{{ applicantName(applicant) }}</span>
                      <span class="shrink-0 text-xs text-muted-foreground">{{ applicantHint(applicant) }}</span>
                      <ComboboxItemIndicator>
                        <CheckIcon class="size-4 shrink-0" />
                      </ComboboxItemIndicator>
                    </ComboboxItem>
                  </ComboboxGroup>
                </ComboboxViewport>
              </ComboboxList>
            </Combobox>
            <p v-if="form.errors.applicantId" class="text-sm text-destructive">{{ form.errors.applicantId }}</p>
            <p v-else class="text-xs text-muted-foreground">Their name and contact number come from their NSRP.</p>
          </div>
          <div class="space-y-2">
            <Label for="demonstrator-category">Category</Label>
            <SearchSelect
              id="demonstrator-category"
              v-model="categoryModel"
              :options="categoryOptions"
              placeholder="Select category"
              class="w-full"
              :disabled="form.lockCategory"
              :aria-invalid="!!form.errors.category"
            />
            <p v-if="form.lockCategory" class="text-xs text-muted-foreground">Listed on a wellness service, so the category can't change.</p>
            <p v-if="form.errors.category" class="text-sm text-destructive">{{ form.errors.category }}</p>
          </div>
          <div class="space-y-2">
            <Label for="demonstrator-remarks">Remarks</Label>
            <Textarea id="demonstrator-remarks" v-model="form.values.remarks" rows="2" maxlength="500" :aria-invalid="!!form.errors.remarks" />
            <p v-if="form.errors.remarks" class="text-sm text-destructive">{{ form.errors.remarks }}</p>
          </div>
          <div class="flex items-center justify-between gap-3 rounded-md border p-3">
            <div>
              <Label for="demonstrator-active">Active</Label>
              <p class="text-xs text-muted-foreground">Inactive demonstrators are not offered when adding a service.</p>
            </div>
            <Switch id="demonstrator-active" v-model="form.values.isActive" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" class="cursor-pointer" :disabled="isSaving" @click="form.open = false">Cancel</Button>
            <Button type="submit" class="cursor-pointer" :disabled="isSaving">
              <Loader2 v-if="isSaving" class="size-4 shrink-0 animate-spin" />
              {{ isSaving ? 'Saving...' : 'Save' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- ─── Delete confirmation ─── -->
    <AlertDialog v-model:open="isDeleteOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {{ pendingDelete?.full_name }}?</AlertDialogTitle>
          <AlertDialogDescription>
            <template v-if="pendingDelete && pendingDelete.service_count > 0">
              They are listed on {{ pendingDelete.service_count }} wellness service{{ pendingDelete.service_count === 1 ? '' : 's' }}, so they can't be
              deleted. Set them inactive instead.
            </template>
            <template v-else>They will be permanently deleted.</template>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            class="cursor-pointer"
            :disabled="isDeleting || (pendingDelete?.service_count ?? 0) > 0"
            @click="confirmDelete"
          >
            <Loader2 v-if="isDeleting" class="size-4 shrink-0 animate-spin" />
            {{ isDeleting ? 'Deleting...' : 'Delete' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
