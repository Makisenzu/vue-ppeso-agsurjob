<script setup lang="ts">
import { ArrowLeft, CheckIcon, ChevronsUpDownIcon, Loader2, UserCheck } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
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
import DatePickerField from '@/components/DatePickerField.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { useHotsForm } from '@/composables/peso/provincialPeso/useHotsForm'

// Record / Edit Hire page (DESIGN.md 5.1: a form page, not a modal). Rendering only.
const {
  todayMax,
  backTo,
  isLoading,
  isNotFound,
  isSubmitting,
  isEditMode,
  isRegistrySource,
  participantOptions,
  vacancyChoices,
  vacancySelectOptions,
  selectedApplicant,
  registrySearchTerm,
  registryResults,
  isSearchingRegistry,
  registryPhone,
  needsManualPhone,
  registrySearchMinLength,
  walkInFields,
  formatRegistryName,
  getRegistryPhone,
  pickApplicant,
  setApplicantSource,
  cancel,
  submitHire,
} = useHotsForm()
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        Back to Hired on the Spot
      </AppLink>
    </Button>

    <header class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ isEditMode ? 'Edit Hire' : 'Record Hire' }}</h1>
      <p class="text-sm text-muted-foreground">Pick the employer and vacancy, then who they hired on the spot.</p>
    </header>

    <div v-if="isLoading && (isEditMode || participantOptions.length === 0)" class="space-y-4">
      <Skeleton v-for="i in 4" :key="i" class="h-10 w-full" />
    </div>

    <Empty v-else-if="isNotFound" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UserCheck />
        </EmptyMedia>
        <EmptyTitle>Hire not found</EmptyTitle>
        <EmptyDescription>It may have been deleted.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <form v-else class="space-y-6" @submit="submitHire">
      <!-- Employer + Vacancy -->
      <section class="grid gap-4 sm:grid-cols-2">
        <FormField v-slot="{ componentField }" name="participantId">
          <FormItem>
            <FormLabel>Employer</FormLabel>
            <FormControl>
              <SearchSelect v-bind="componentField" :disabled="isSubmitting" :options="participantOptions" placeholder="Select employer" class="w-full" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="jobFairVacancyId">
          <FormItem>
            <FormLabel>Vacancy</FormLabel>
            <FormControl>
              <SearchSelect
                v-bind="componentField"
                :options="vacancySelectOptions"
                :disabled="isSubmitting || vacancyChoices.length === 0"
                :placeholder="vacancyChoices.length ? 'Select vacancy' : 'Select an employer first'"
                search-placeholder="Search vacancy..."
                class="w-full"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </section>

      <Separator />

      <!-- Applicant -->
      <section class="grid gap-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-base font-semibold">Hired Applicant</h2>
          <div class="inline-flex rounded-md border p-0.5" role="group" aria-label="Applicant source">
            <Button
              type="button"
              size="sm"
              :variant="isRegistrySource ? 'secondary' : 'ghost'"
              :aria-pressed="isRegistrySource"
              :disabled="isSubmitting"
              @click="setApplicantSource('registry')"
            >
              From Registry
            </Button>
            <Button
              type="button"
              size="sm"
              :variant="isRegistrySource ? 'ghost' : 'secondary'"
              :aria-pressed="!isRegistrySource"
              :disabled="isSubmitting"
              @click="setApplicantSource('walk-in')"
            >
              Walk-in
            </Button>
          </div>
        </div>

        <template v-if="isRegistrySource">
          <FormField name="applicantId">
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
                      <ComboboxItem v-for="applicant in registryResults" :key="applicant.id" :value="applicant">
                        <span class="min-w-0 flex-1 truncate">{{ formatRegistryName(applicant) }}</span>
                        <span class="shrink-0 text-xs text-muted-foreground">{{ getRegistryPhone(applicant) }}</span>
                        <ComboboxItemIndicator>
                          <CheckIcon class="size-4 shrink-0" />
                        </ComboboxItemIndicator>
                      </ComboboxItem>
                    </ComboboxGroup>
                  </ComboboxViewport>
                </ComboboxList>
              </Combobox>
              <FormDescription>Name and contact details come from the registry.</FormDescription>
              <FormMessage />
            </FormItem>
          </FormField>

          <!-- Read-only registry details -->
          <dl v-if="selectedApplicant" class="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            <div class="space-y-1">
              <dt class="text-xs text-muted-foreground">Contact Number</dt>
              <dd class="text-sm font-medium">{{ registryPhone || '—' }}</dd>
            </div>
            <div class="min-w-0 space-y-1">
              <dt class="text-xs text-muted-foreground">Email</dt>
              <dd class="text-sm font-medium break-all">{{ selectedApplicant.email || '—' }}</dd>
            </div>
          </dl>

          <FormField v-if="needsManualPhone" v-slot="{ componentField }" name="contactPhone">
            <FormItem>
              <FormLabel>Contact Number</FormLabel>
              <FormControl>
                <Input v-bind="componentField" type="tel" placeholder="09XX XXX XXXX" :disabled="isSubmitting" />
              </FormControl>
              <FormDescription>No contact number in the registry.</FormDescription>
              <FormMessage />
            </FormItem>
          </FormField>
        </template>

        <div v-else class="grid gap-4 sm:grid-cols-2">
          <FormField v-for="field in walkInFields" :key="field.name" v-slot="{ componentField }" :name="field.name">
            <FormItem>
              <FormLabel>{{ field.label }}</FormLabel>
              <FormControl>
                <Input v-bind="componentField" :type="'type' in field ? field.type : 'text'" :placeholder="field.placeholder" :disabled="isSubmitting" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>
      </section>

      <Separator />

      <!-- Hire Details -->
      <section class="grid gap-4 sm:grid-cols-2">
        <FormField v-slot="{ componentField }" name="hiredDate">
          <FormItem>
            <FormLabel>Hired Date</FormLabel>
            <FormControl>
              <DatePickerField v-bind="componentField" :max="todayMax" :disabled="isSubmitting" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="remarks">
          <FormItem class="sm:col-span-2">
            <FormLabel>Remarks</FormLabel>
            <FormControl>
              <Textarea v-bind="componentField" rows="3" placeholder="Optional notes" :disabled="isSubmitting" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </section>

      <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" :disabled="isSubmitting" @click="cancel">Cancel</Button>
        <Button type="submit" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
          {{ isSubmitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Record Hire' }}
        </Button>
      </div>
    </form>
  </div>
</template>
