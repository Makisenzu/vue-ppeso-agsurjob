<script setup lang="ts">
import { ArrowLeft, CheckIcon, ChevronsUpDownIcon, Loader2, Users } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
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
import SearchSelect from '@/components/SearchSelect.vue'
import { useJobFairAttendeeForm } from '@/composables/peso/provincialPeso/useJobFairAttendeeForm'

// Add / Edit Attendee page (DESIGN.md 5.1: a form page, not a modal). Rendering only.
const {
  backTo,
  isLoading,
  isNotFound,
  isSubmitting,
  isEditMode,
  selectedApplicant,
  registrySearchTerm,
  registryResults,
  isSearchingRegistry,
  listedApplicantIds,
  registrySearchMinLength,
  statusOptions,
  pickApplicant,
  formatRegistryName,
  getRegistryPhone,
  cancel,
  submitAttendee,
} = useJobFairAttendeeForm()
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-2xl space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        Back to Attendees
      </AppLink>
    </Button>

    <header class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ isEditMode ? 'Edit Attendee' : 'Add Attendee' }}</h1>
      <p class="text-sm text-muted-foreground">
        {{ isEditMode ? 'Update this applicant’s attendance.' : 'Pick a registry applicant who took part in this job fair.' }}
      </p>
    </header>

    <div v-if="isEditMode && isLoading" class="space-y-4">
      <Skeleton v-for="i in 3" :key="i" class="h-10 w-full" />
    </div>

    <Empty v-else-if="isNotFound" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Users />
        </EmptyMedia>
        <EmptyTitle>Attendee not found</EmptyTitle>
        <EmptyDescription>They may have been removed from this job fair.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <form v-else class="space-y-6" @submit="submitAttendee">
      <!-- Applicant: fixed when editing -->
      <div v-if="isEditMode" class="space-y-1">
        <p class="text-xs text-muted-foreground">Applicant</p>
        <p class="text-sm font-medium">{{ selectedApplicant ? formatRegistryName(selectedApplicant) : 'Unknown applicant' }}</p>
      </div>

      <FormField v-else name="applicantId">
        <FormItem>
          <FormLabel>Applicant</FormLabel>
          <Combobox
            :model-value="selectedApplicant"
            v-model:search-term="registrySearchTerm"
            :ignore-filter="true"
            by="id"
            @update:model-value="pickApplicant"
          >
            <ComboboxAnchor as-child>
              <ComboboxTrigger as-child>
                <Button type="button" variant="outline" class="w-full justify-between overflow-hidden font-normal" :disabled="isSubmitting">
                  <span class="min-w-0 flex-1 truncate text-left">
                    <template v-if="selectedApplicant">{{ formatRegistryName(selectedApplicant) }}</template>
                    <span v-else class="text-muted-foreground">Search the applicant registry...</span>
                  </span>
                  <ChevronsUpDownIcon class="size-4 shrink-0 opacity-50" />
                </Button>
              </ComboboxTrigger>
            </ComboboxAnchor>

            <ComboboxList>
              <ComboboxInput
                placeholder="Type a first name or surname..."
                @input="registrySearchTerm = ($event.target as HTMLInputElement).value"
              />
              <ComboboxViewport>
                <div v-if="isSearchingRegistry" class="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                  <Loader2 class="size-4 animate-spin" />
                  Searching...
                </div>
                <ComboboxEmpty v-else>
                  {{ registrySearchTerm.trim().length < registrySearchMinLength ? `Type at least ${registrySearchMinLength} letters.` : 'No applicant found.' }}
                </ComboboxEmpty>
                <ComboboxGroup>
                  <ComboboxItem
                    v-for="applicant in registryResults"
                    :key="applicant.id"
                    :value="applicant"
                    :disabled="listedApplicantIds.has(applicant.id)"
                  >
                    <span class="min-w-0 flex-1 truncate">{{ formatRegistryName(applicant) }}</span>
                    <span class="shrink-0 text-xs text-muted-foreground">
                      {{ listedApplicantIds.has(applicant.id) ? 'Already listed' : getRegistryPhone(applicant) }}
                    </span>
                    <ComboboxItemIndicator>
                      <CheckIcon class="size-4 shrink-0" />
                    </ComboboxItemIndicator>
                  </ComboboxItem>
                </ComboboxGroup>
              </ComboboxViewport>
            </ComboboxList>
          </Combobox>
          <FormDescription>Only registry applicants can be listed, once per job fair.</FormDescription>
          <FormMessage />
        </FormItem>
      </FormField>

      <FormField v-slot="{ componentField }" name="status">
        <FormItem>
          <FormLabel>Status</FormLabel>
          <FormControl>
            <SearchSelect v-bind="componentField" :disabled="isSubmitting" :options="statusOptions" placeholder="Select status" class="w-full sm:w-60" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>

      <FormField v-slot="{ componentField }" name="remarks">
        <FormItem>
          <FormLabel>Remarks</FormLabel>
          <FormControl>
            <Textarea v-bind="componentField" rows="3" placeholder="Optional notes" :disabled="isSubmitting" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>

      <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" :disabled="isSubmitting" @click="cancel">Cancel</Button>
        <Button type="submit" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
          {{ isSubmitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Add Attendee' }}
        </Button>
      </div>
    </form>
  </div>
</template>
