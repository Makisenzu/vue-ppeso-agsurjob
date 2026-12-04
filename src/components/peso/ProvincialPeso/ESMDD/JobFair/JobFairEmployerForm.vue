<script setup lang="ts">
import { ArrowLeft, Building2, Loader2, Search } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import NsrpForm2Fields from '@/components/NsrpForm2Fields.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { useJobFairParticipantForm } from '@/composables/peso/provincialPeso/useJobFairParticipantForm'

// Add / Edit Employer page (DESIGN.md 5.1: a form page, not a modal). Rendering only.
const {
  backTo,
  isLoading,
  isNotFound,
  isSubmitting,
  isEditMode,
  cancel,
  submitParticipant,
  establishmentQuery,
  establishmentResults,
  isSearchingEstablishments,
  isLoadingEstablishment,
  selectedEstablishment,
  selectEstablishment,
  clearSelectedEstablishment,
  describeEstablishment,
  establishmentSearchMinLength,
  statusOptions,
} = useJobFairParticipantForm()
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        Back to Employers
      </AppLink>
    </Button>

    <header class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ isEditMode ? 'Edit Employer' : 'Add Employer' }}</h1>
      <p class="text-sm text-muted-foreground">
        {{ isEditMode ? 'Changes update this establishment in every activity it joins.' : 'Pick an establishment on file or register a new one.' }}
      </p>
    </header>

    <div v-if="isEditMode && isLoading" class="space-y-4">
      <Skeleton v-for="i in 4" :key="i" class="h-10 w-full" />
    </div>

    <Empty v-else-if="isNotFound" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Building2 />
        </EmptyMedia>
        <EmptyTitle>Employer not found</EmptyTitle>
        <EmptyDescription>It may have been removed from this job fair.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <form v-else class="space-y-6" @submit="submitParticipant">
      <!-- Existing establishment picker (add mode) -->
      <section v-if="!isEditMode" class="grid gap-2">
        <div
          v-if="selectedEstablishment"
          class="flex items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2"
        >
          <div class="min-w-0 text-sm">
            <div class="truncate font-medium">{{ selectedEstablishment.business_name }}</div>
            <div class="truncate text-xs text-muted-foreground">Saving updates this record and adds it to the job fair.</div>
          </div>
          <Button type="button" variant="ghost" size="sm" :disabled="isSubmitting" @click="clearSelectedEstablishment">
            Change
          </Button>
        </div>

        <template v-else>
          <Label for="establishment-search">Find an existing establishment</Label>
          <div class="relative">
            <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="establishment-search"
              v-model="establishmentQuery"
              class="pl-8"
              placeholder="Business name, trade name, acronym or TIN"
              autocomplete="off"
              :disabled="isSubmitting || isLoadingEstablishment"
            />
            <Loader2
              v-if="isSearchingEstablishments || isLoadingEstablishment"
              class="absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            />
          </div>

          <ul v-if="establishmentResults.length" class="max-h-48 divide-y overflow-y-auto rounded-md border">
            <li v-for="result in establishmentResults" :key="result.id">
              <button
                type="button"
                class="flex w-full flex-col items-start px-3 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                :disabled="isLoadingEstablishment"
                @click="selectEstablishment(result)"
              >
                <span class="font-medium">{{ result.business_name }}</span>
                <span class="text-xs text-muted-foreground">{{ describeEstablishment(result) }}</span>
              </button>
            </li>
          </ul>
          <p
            v-else-if="establishmentQuery.trim().length >= establishmentSearchMinLength && !isSearchingEstablishments"
            class="text-xs text-muted-foreground"
          >
            No establishment found. Fill in the form below to register a new one.
          </p>
          <p v-else class="text-xs text-muted-foreground">Leave this empty to register a new establishment.</p>
        </template>
      </section>

      <Separator v-if="!isEditMode" />

      <!-- NSRP Form 2: employer, contact and office address -->
      <NsrpForm2Fields :disabled="isSubmitting" />

      <Separator />

      <FormField v-slot="{ componentField }" name="status">
        <FormItem>
          <FormLabel>Participation Status</FormLabel>
          <FormControl>
            <SearchSelect
              v-bind="componentField"
              :disabled="isSubmitting"
              :options="statusOptions"
              placeholder="Select status"
              class="w-full sm:w-60"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>

      <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" :disabled="isSubmitting" @click="cancel">Cancel</Button>
        <Button type="submit" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
          {{ isSubmitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Add Employer' }}
        </Button>
      </div>
    </form>
  </div>
</template>
