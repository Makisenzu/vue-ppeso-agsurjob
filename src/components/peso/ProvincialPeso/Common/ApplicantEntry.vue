<script setup lang="ts">
import {
  Check,
  Download,
  Eye,
  Filter,
  Link2,
  Loader2,
  MapPin,
  Minus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  X,
} from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { useApplicantEntry } from '@/composables/peso/provincialPeso/useApplicantEntry'

const {
  filteredCount,
  paginatedApplicants,
  visiblePages,
  municipalityFilterOptions,
  programFilterOptions,
  totalPages,
  statsSummary,
  isLoading,
  searchQuery,
  selectedGenderFilter,
  selectedEmploymentStatusFilter,
  selectedProgramFilter,
  selectedMunicipalityFilter,
  selectedEnteredByFilter,
  entrySourceOptions,
  entrySourceLabel,
  getProgramCategoriesText,
  toggleEnteredByFilter,
  currentPage,
  pageSize,
  openDetails,
  openAddApplicant,
  openRegistrationLinks,
  resetFilters,
  refreshApplicants,
  exportCsv,
  isExporting,
  formatDateDisplay,
  toggleProgramFilter,
  clearSearch,
  setPage,
  prevPage,
  nextPage,
  applicantToDelete,
  isDeleteDialogOpen,
  isDeleting,
  promptDeleteApplicant,
  cancelDeleteApplicant,
  confirmDeleteApplicant,
  selectedApplicantIds,
  isAllSelected,
  isIndeterminate,
  toggleSelectAll,
  toggleSelectApplicant,
  clearSelection,
  isBulkDeleteDialogOpen,
  isBulkDeleting,
  handleBulkDelete,
  getApplicantCard,
  getApplicantSwipeActions,
  canDelete,
  canDeleteApplicant,
  isMunicipal,
  municipality,
} = useApplicantEntry()
</script>

<template>
  <!-- ─── Registry Table View ─── -->
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header & Title ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
          Applicant Registry
        </h1>
        <p class="text-sm text-muted-foreground">
          {{ isMunicipal ? `Jobseekers of ${municipality || 'your municipality'} and everyone your office served.` : 'All registered jobseekers across Agusan del Sur.' }}
        </p>
      </div>

      <!-- Quick Action Buttons -->
      <div class="flex items-center gap-2 self-start sm:self-auto flex-wrap">
        <Button
          size="sm"
          class="gap-1.5 text-xs cursor-pointer shadow-xs"
          @click="openAddApplicant"
        >
          <UserPlus class="h-3.5 w-3.5" />
          <span>New Applicant</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          class="gap-1.5 text-xs cursor-pointer shadow-xs"
          @click="openRegistrationLinks"
        >
          <Link2 class="h-3.5 w-3.5" />
          <span>Registration Links</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          class="gap-1.5 text-xs cursor-pointer shadow-xs"
          :disabled="isExporting"
          @click="exportCsv"
        >
          <Download class="h-3.5 w-3.5" />
          <span>{{ isExporting ? 'Exporting...' : 'Export CSV' }}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          class="gap-1.5 text-xs cursor-pointer shadow-xs"
          :disabled="isLoading"
          @click="refreshApplicants"
        >
          <RefreshCw :class="['h-3.5 w-3.5', isLoading && 'animate-spin']" />
          <span>Refresh</span>
        </Button>
      </div>
    </div>

    <!-- ─── Metric Cards: Total Entry, GIP Applicants, TUPAD, SPES ─── -->
    <div class="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4">
      <!-- 1. Total Entry -->
      <Card
        class="border shadow-xs bg-card/60 backdrop-blur-xs hover:border-primary/40 transition-all cursor-pointer"
        :class="selectedProgramFilter === 'ALL' ? 'border-primary ring-2 ring-primary/20 shadow-sm' : ''"
        @click="selectedProgramFilter = 'ALL'"
      >
        <CardContent class="p-4 flex items-center justify-between">
          <div class="space-y-0.5 min-w-0">
            <p class="text-xs font-medium text-muted-foreground truncate">Total Entry</p>
            <p class="text-2xl font-bold tracking-tight font-mono text-foreground">
              {{ statsSummary.total.toLocaleString() }}
            </p>
            <p class="text-[11px] text-muted-foreground truncate">
              All Registered Applicants
            </p>
          </div>
        </CardContent>
      </Card>

      <!-- 2. GIP Applicants -->
      <Card
        class="border shadow-xs bg-card/60 backdrop-blur-xs hover:border-blue-500/40 transition-all cursor-pointer"
        :class="selectedProgramFilter === 'GIP' ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-sm' : ''"
        @click="toggleProgramFilter('GIP')"
      >
        <CardContent class="p-4 flex items-center justify-between">
          <div class="space-y-0.5 min-w-0">
            <p class="text-xs font-medium text-muted-foreground truncate">GIP Applicants</p>
            <p class="text-2xl font-bold tracking-tight font-mono text-blue-600 dark:text-blue-400">
              {{ statsSummary.gip.toLocaleString() }}
            </p>
            <p class="text-[11px] text-muted-foreground truncate">
              Government Internship Program
            </p>
          </div>
        </CardContent>
      </Card>

      <!-- 3. TUPAD -->
      <Card
        class="border shadow-xs bg-card/60 backdrop-blur-xs hover:border-emerald-500/40 transition-all cursor-pointer"
        :class="selectedProgramFilter === 'TUPAD' ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm' : ''"
        @click="toggleProgramFilter('TUPAD')"
      >
        <CardContent class="p-4 flex items-center justify-between">
          <div class="space-y-0.5 min-w-0">
            <p class="text-xs font-medium text-muted-foreground truncate">TUPAD</p>
            <p class="text-2xl font-bold tracking-tight font-mono text-emerald-600 dark:text-emerald-400">
              {{ statsSummary.tupad.toLocaleString() }}
            </p>
            <p class="text-[11px] text-muted-foreground truncate">
              TUPAD Applicants
            </p>
          </div>
        </CardContent>
      </Card>

      <!-- 4. SPES -->
      <Card
        class="border shadow-xs bg-card/60 backdrop-blur-xs hover:border-amber-500/40 transition-all cursor-pointer"
        :class="selectedProgramFilter === 'SPES' ? 'border-amber-500 ring-2 ring-amber-500/20 shadow-sm' : ''"
        @click="toggleProgramFilter('SPES')"
      >
        <CardContent class="p-4 flex items-center justify-between">
          <div class="space-y-0.5 min-w-0">
            <p class="text-xs font-medium text-muted-foreground truncate">SPES</p>
            <p class="text-2xl font-bold tracking-tight font-mono text-amber-600 dark:text-amber-400">
              {{ statsSummary.spes.toLocaleString() }}
            </p>
            <p class="text-[11px] text-muted-foreground truncate">
              Student Employment
            </p>
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- ─── Entered By: who put each jobseeker in the registry (click to filter) ─── -->
    <div class="flex flex-wrap items-center gap-2 -mt-2">
      <span class="text-xs text-muted-foreground">Entered by:</span>
      <button
        v-for="source in entrySourceOptions"
        :key="source.value"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer hover:border-primary/40"
        :class="selectedEnteredByFilter === source.value
          ? 'border-primary bg-primary/10 text-foreground ring-2 ring-primary/20'
          : 'bg-card/60 text-muted-foreground'"
        @click="toggleEnteredByFilter(source.value)"
      >
        <span>{{ source.label }}</span>
        <span class="font-mono font-semibold text-foreground">{{ source.count.toLocaleString() }}</span>
      </button>
    </div>

    <!-- ─── Main Data Table Card ─── -->
    <Card class="border shadow-xs">
      <CardHeader class="pb-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle class="text-lg font-semibold flex items-center gap-2">
              Registered Jobseekers
            </CardTitle>
            <CardDescription class="text-xs">
              Showing {{ filteredCount.toLocaleString() }} of {{ statsSummary.total.toLocaleString() }} applicant records
            </CardDescription>
          </div>
        </div>

        <!-- ─── Search & Multi-Filter Bar ─── -->
        <div
          class="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3"
          :class="isMunicipal ? 'lg:grid-cols-6' : 'lg:grid-cols-7'"
        >
          <!-- Search input -->
          <div class="sm:col-span-2 relative">
            <Search class="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              v-model="searchQuery"
              placeholder="Search by name, email, course, occupation, program..."
              class="pl-9 text-xs h-9"
            />
            <button
              v-if="searchQuery"
              class="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
              @click="clearSearch"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <!-- Municipality Filter: Provincial PESO only -->
          <div v-if="!isMunicipal">
            <SearchSelect
              :model-value="selectedMunicipalityFilter"
              :options="municipalityFilterOptions"
              placeholder="All Municipalities"
              search-placeholder="Search municipality..."
              class="w-full text-xs"
              @update:model-value="(val) => (selectedMunicipalityFilter = String(val))"
            />
          </div>

          <!-- Employment Status Filter -->
          <div>
            <select
              v-model="selectedEmploymentStatusFilter"
              class="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">All Employment Status</option>
              <option value="Employed">Employed</option>
              <option value="Unemployed">Unemployed</option>
              <option value="Self-Employed">Self-Employed</option>
            </select>
          </div>

          <!-- Sex / Gender Filter -->
          <div>
            <select
              v-model="selectedGenderFilter"
              class="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>

          <!-- Program Filter (SPES, GIP, TUPAD, JobStart, DILEEP, TESDA) -->
          <div>
            <SearchSelect
              :model-value="selectedProgramFilter"
              :options="programFilterOptions"
              placeholder="All Programs"
              search-placeholder="Search program..."
              class="w-full text-xs"
              @update:model-value="(val) => (selectedProgramFilter = String(val))"
            />
          </div>

          <!-- Entered By Filter -->
          <div>
            <select
              v-model="selectedEnteredByFilter"
              class="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">All Entries</option>
              <option v-for="source in entrySourceOptions" :key="source.value" :value="source.value">
                {{ source.label }}
              </option>
            </select>
          </div>
        </div>
      </CardHeader>

      <CardContent class="p-0">
        <!-- ─── Bulk Action Bar ─── -->
        <div
          v-if="canDelete && selectedApplicantIds.length > 0"
          class="flex items-center justify-between gap-3 px-4 py-2.5 bg-primary/10 border-t border-b border-primary/20 text-xs text-foreground transition-all animate-in fade-in"
        >
          <div class="flex items-center gap-2">
            <span class="font-semibold text-primary">{{ selectedApplicantIds.length }}</span>
            <span class="text-muted-foreground">applicant{{ selectedApplicantIds.length > 1 ? 's' : '' }} selected</span>
            <span class="text-muted-foreground">•</span>
            <Button
              variant="ghost"
              size="sm"
              class="h-6 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              @click="clearSelection"
            >
              Clear selection
            </Button>
          </div>
          <Button
            variant="destructive"
            size="sm"
            class="h-7 text-xs gap-1.5 cursor-pointer shadow-xs"
            @click="isBulkDeleteDialogOpen = true"
          >
            <Trash2 class="h-3.5 w-3.5" />
            <span>Delete Selected ({{ selectedApplicantIds.length }})</span>
          </Button>
        </div>

        <!-- ─── Mobile: swipeable cards (DESIGN.md 13.2) ─── -->
        <SwipeCardList
          class="border-t p-3 md:hidden"
          :items="paginatedApplicants"
          :item-key="(applicant) => applicant.id"
          :card="getApplicantCard"
          :actions="getApplicantSwipeActions"
          :loading="isLoading"
          hint="Swipe left on an applicant for actions."
          :is-selected="(applicant) => selectedApplicantIds.includes(applicant.id)"
          :all-selected="isAllSelected ? true : isIndeterminate ? 'indeterminate' : false"
          @toggle="(applicant, value) => toggleSelectApplicant(applicant.id, value)"
          @toggle-all="toggleSelectAll"
        >
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">
              {{ statsSummary.total === 0 ? 'No applicants registered yet.' : 'No matching applicant records.' }}
            </p>
          </template>
        </SwipeCardList>

        <!-- ─── Desktop: table ─── -->
        <div class="relative hidden overflow-x-auto border-t md:block">
          <Table>
            <TableHeader class="bg-muted/40">
              <TableRow>
                <TableHead class="w-12 px-4 text-center">
                  <Checkbox
                    :model-value="isAllSelected ? true : isIndeterminate ? 'indeterminate' : false"
                    aria-label="Select all applicants on page"
                    @update:model-value="toggleSelectAll"
                  >
                    <template #default="{ modelValue }">
                      <Minus v-if="modelValue === 'indeterminate'" class="h-3 w-3 stroke-3" />
                      <Check v-else class="h-3.5 w-3.5" />
                    </template>
                  </Checkbox>
                </TableHead>
                <TableHead class="w-60 text-left text-xs font-semibold">Applicant Profile</TableHead>
                <TableHead class="text-center text-xs font-semibold">Sex & Age</TableHead>
                <TableHead class="text-center text-xs font-semibold">Municipality</TableHead>
                <TableHead class="text-center text-xs font-semibold">Programs & Categories</TableHead>
                <TableHead class="text-center text-xs font-semibold">Entered By</TableHead>
                <TableHead class="text-center text-xs font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <!-- Loading State -->
              <template v-if="isLoading">
                <TableRow>
                  <TableCell colspan="7" class="h-44 text-center text-muted-foreground">
                    <div class="flex flex-col items-center justify-center gap-2 py-6">
                      <Loader2 class="h-8 w-8 animate-spin text-primary" />
                      <p class="text-xs text-muted-foreground">Loading applicants from applicants.applicants...</p>
                    </div>
                  </TableCell>
                </TableRow>
              </template>

              <!-- Data Rows -->
              <template v-else-if="paginatedApplicants.length > 0">
                <TableRow
                  v-for="applicant in paginatedApplicants"
                  :key="applicant.id"
                  :class="[
                    'transition-colors hover:bg-muted/30',
                    selectedApplicantIds.includes(applicant.id) ? 'bg-primary/5 dark:bg-primary/10' : '',
                  ]"
                >
                  <!-- Multi-select Checkbox -->
                  <TableCell class="py-3 px-4 text-center" @click.stop>
                    <Checkbox
                      :model-value="selectedApplicantIds.includes(applicant.id)"
                      :disabled="!canDeleteApplicant(applicant)"
                      :aria-label="'Select ' + applicant.fullName"
                      @update:model-value="(val) => toggleSelectApplicant(applicant.id, val)"
                    />
                  </TableCell>

                  <!-- Applicant Profile -->
                  <TableCell class="py-3 text-left">
                    <div class="flex items-center gap-3">
                      <div class="flex flex-col min-w-0">
                        <span class="font-semibold text-xs sm:text-sm text-foreground truncate">
                          {{ applicant.fullName }}
                        </span>
                      </div>
                    </div>
                  </TableCell>

                  <!-- Sex & Age -->
                  <TableCell class="py-3 text-center">
                    <div class="flex flex-col items-center text-xs">
                      <span class="font-medium text-foreground">{{ applicant.sex }}</span>
                      <span class="text-[11px] text-muted-foreground">
                        {{ applicant.age ? `${applicant.age} yrs old` : formatDateDisplay(applicant.dateOfBirth) }}
                      </span>
                    </div>
                  </TableCell>

                  <!-- Location -->
                  <TableCell class="py-3 text-center">
                    <div class="flex flex-col items-center text-xs">
                      <span class="font-medium text-foreground flex items-center gap-1 justify-center">
                        <MapPin class="h-3 w-3 text-muted-foreground shrink-0" />
                        {{ applicant.address.municipality }}
                      </span>
                    </div>
                  </TableCell>

                  <!-- Programs & Special Categories (GIP, TUPAD, SPES, 4Ps, PWD, OFW) -->
                  <TableCell class="py-3 text-center">
                    <span class="block max-w-48 mx-auto text-xs text-foreground">
                      {{ getProgramCategoriesText(applicant) }}
                    </span>
                  </TableCell>

                  <!-- Entered By -->
                  <TableCell class="py-3 text-center">
                    <span class="text-xs text-foreground whitespace-nowrap">
                      {{ entrySourceLabel(applicant.enteredBy) }}
                    </span>
                  </TableCell>

                  <!-- Action -->
                  <TableCell class="py-3 text-center">
                    <div class="flex items-center justify-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        class="h-8 gap-1.5 text-xs cursor-pointer"
                        @click="openDetails(applicant)"
                      >
                        <Eye class="h-3.5 w-3.5" />
                        <span>Details</span>
                      </Button>
                      <Button
                        v-if="canDeleteApplicant(applicant)"
                        variant="ghost"
                        size="sm"
                        class="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        title="Delete applicant"
                        :aria-label="'Delete ' + applicant.fullName"
                        @click="promptDeleteApplicant(applicant)"
                      >
                        <Trash2 class="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              </template>

              <!-- Empty State: Zero matches -->
              <TableRow v-else>
                <TableCell colspan="7" class="h-44 text-center text-muted-foreground">
                  <div class="flex flex-col items-center justify-center gap-2 py-6">
                    <Filter class="h-8 w-8 text-muted-foreground/50" />
                    <p class="text-sm font-semibold text-foreground">
                      {{ statsSummary.total === 0 ? 'No applicants registered yet' : 'No matching applicant records' }}
                    </p>
                    <p class="text-xs text-muted-foreground max-w-sm">
                      {{ statsSummary.total === 0
                        ? 'Applicant records will appear here as they sign up and complete their DOLE NSRP profiles.'
                        : 'Try adjusting your search query or filter selections.'
                      }}
                    </p>
                    <Button
                      v-if="statsSummary.total > 0"
                      size="sm"
                      variant="outline"
                      class="mt-2 text-xs cursor-pointer"
                      @click="resetFilters"
                    >
                      Clear Filters
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <!-- ─── Table Pagination ─── -->
        <div class="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t text-xs text-muted-foreground">
          <div>
            Showing <span class="font-medium text-foreground">{{ filteredCount === 0 ? 0 : (currentPage - 1) * pageSize + 1 }}</span>
            to <span class="font-medium text-foreground">{{ Math.min(currentPage * pageSize, filteredCount) }}</span>
            of <span class="font-medium text-foreground">{{ filteredCount.toLocaleString() }}</span> applicants
          </div>

          <div class="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              class="h-8 text-xs px-2.5 cursor-pointer"
              :disabled="currentPage <= 1"
              @click="prevPage"
            >
              Previous
            </Button>
            <div class="flex items-center gap-1">
              <Button
                v-for="p in visiblePages"
                :key="p"
                size="sm"
                :variant="currentPage === p ? 'default' : 'outline'"
                class="h-8 w-8 p-0 text-xs cursor-pointer"
                @click="setPage(p)"
              >
                {{ p }}
              </Button>
              <span v-if="visiblePages[visiblePages.length - 1] < totalPages" class="text-xs px-1">... {{ totalPages.toLocaleString() }}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              class="h-8 text-xs px-2.5 cursor-pointer"
              :disabled="currentPage >= totalPages"
              @click="nextPage"
            >
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>

    <!-- ─── Delete Applicant Confirmation Dialog ─── -->
    <Dialog
      :open="isDeleteDialogOpen"
      @update:open="(open) => { if (!open && !isDeleting) cancelDeleteApplicant() }"
    >
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive shrink-0">
              <Trash2 class="h-5 w-5" />
            </div>
            <div>
              <DialogTitle class="text-base font-semibold">Delete Applicant</DialogTitle>
              <DialogDescription class="text-xs text-muted-foreground mt-0.5">
                Remove this record from the registry.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div v-if="applicantToDelete" class="py-2 space-y-3 text-xs">
          <div class="rounded-lg border bg-muted/30 p-3 space-y-2">
            <div class="flex justify-between items-center gap-3">
              <span class="text-muted-foreground">Full Name:</span>
              <span class="font-semibold text-foreground text-right">{{ applicantToDelete.fullName }}</span>
            </div>
            <div class="flex justify-between items-center gap-3">
              <span class="text-muted-foreground">Municipality:</span>
              <span class="font-medium text-foreground text-right">{{ applicantToDelete.address.municipality }}</span>
            </div>
            <div class="flex justify-between items-center gap-3">
              <span class="text-muted-foreground">Programs:</span>
              <span class="font-medium text-foreground text-right">
                {{ applicantToDelete.referredPrograms.length > 0 ? applicantToDelete.referredPrograms.join(', ') : 'None' }}
              </span>
            </div>
          </div>

          <p class="text-muted-foreground leading-relaxed">
            Delete <strong class="text-foreground">{{ applicantToDelete.fullName }}</strong> and their GIP/SPES referrals? This can't be undone.
          </p>
        </div>

        <DialogFooter class="flex flex-row items-center justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            class="text-xs cursor-pointer"
            :disabled="isDeleting"
            @click="cancelDeleteApplicant"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            class="text-xs gap-1.5 cursor-pointer"
            :disabled="isDeleting"
            @click="confirmDeleteApplicant"
          >
            <Loader2 v-if="isDeleting" class="h-3.5 w-3.5 animate-spin" />
            <span>{{ isDeleting ? 'Deleting...' : 'Confirm Delete' }}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- ─── Bulk Delete Applicants Dialog ─── -->
    <Dialog
      :open="isBulkDeleteDialogOpen"
      @update:open="(open) => { if (!isBulkDeleting) isBulkDeleteDialogOpen = open }"
    >
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle class="text-destructive flex items-center gap-2">
            <Trash2 class="h-5 w-5" />
            <span>Delete Selected Applicants</span>
          </DialogTitle>
          <DialogDescription class="text-xs leading-relaxed">
            Delete <strong class="text-foreground">{{ selectedApplicantIds.length }}</strong> record{{ selectedApplicantIds.length > 1 ? 's' : '' }} and their GIP/SPES referrals? Ones with a deployment or user account are skipped. This can't be undone.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter class="flex flex-row items-center justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            class="text-xs cursor-pointer"
            :disabled="isBulkDeleting"
            @click="isBulkDeleteDialogOpen = false"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            class="text-xs gap-1.5 cursor-pointer"
            :disabled="isBulkDeleting || selectedApplicantIds.length === 0"
            @click="handleBulkDelete"
          >
            <Loader2 v-if="isBulkDeleting" class="h-3.5 w-3.5 animate-spin" />
            <Trash2 v-else class="h-3.5 w-3.5" />
            <span>{{ isBulkDeleting ? 'Deleting...' : `Delete ${selectedApplicantIds.length} Applicant${selectedApplicantIds.length > 1 ? 's' : ''}` }}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>