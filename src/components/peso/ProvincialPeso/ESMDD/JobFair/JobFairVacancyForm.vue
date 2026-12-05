<script setup lang="ts">
import { ArrowLeft, Briefcase, Loader2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import DatePickerField from '@/components/DatePickerField.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import SalaryInput from '@/components/SalaryInput.vue'
import JobVacancyCourseFields from '@/components/JobVacancyCourseFields.vue'
import JobVacancySkillsField from '@/components/JobVacancySkillsField.vue'
import { useJobVacancyForm } from '@/composables/peso/provincialPeso/useJobVacancyForm'

// Add / Edit Vacancy page for a job fair employer (DESIGN.md 5.1: a form page, not a modal). Rendering only.
const {
  backTo,
  participant,
  isLoading,
  isNotFound,
  cancel,
  qualificationFields,
  isSubmitting,
  isEditMode,
  acceptsPwd,
  hasOtherDisability,
  formValues,
  toggleDisability,
  submitVacancy,
  natureOfWorkOptions,
  salaryGradeOptions,
  salaryStepOptions,
  salaryRateOptions,
  hasSalaryGrade,
  selectSalaryGrade,
  selectSalaryStep,
  disabilityOptions,
  statusOptions,
} = useJobVacancyForm()
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        Back to Vacancies
      </AppLink>
    </Button>

    <header class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ isEditMode ? 'Edit Vacancy' : 'Add Vacancy' }}</h1>
      <p v-if="participant" class="text-sm text-muted-foreground">{{ participant.business_name }}</p>
    </header>

    <div v-if="isLoading && (isEditMode || !participant)" class="space-y-4">
      <Skeleton v-for="i in 5" :key="i" class="h-10 w-full" />
    </div>

    <Empty v-else-if="isNotFound" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Briefcase />
        </EmptyMedia>
        <EmptyTitle>Vacancy not found</EmptyTitle>
        <EmptyDescription>It may have been removed from this job fair.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <form v-else class="space-y-6" @submit="submitVacancy">
      <!-- Position -->
      <section class="grid gap-4">
        <h2 class="text-base font-semibold">Position</h2>

        <FormField v-slot="{ componentField }" name="positionTitle">
          <FormItem>
            <FormLabel>Position Title</FormLabel>
            <FormControl>
              <Input v-bind="componentField" placeholder="e.g. Production Operator" :disabled="isSubmitting" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <div class="grid gap-4 sm:grid-cols-2">
          <FormField v-slot="{ componentField }" name="natureOfWork">
            <FormItem>
              <FormLabel>Nature of Work</FormLabel>
              <FormControl>
                <SearchSelect
                  v-bind="componentField"
                  :disabled="isSubmitting"
                  :options="natureOfWorkOptions"
                  placeholder="Select nature of work"
                  class="w-full"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="vacancyCount">
            <FormItem>
              <FormLabel>Number of Openings</FormLabel>
              <FormControl>
                <Input v-bind="componentField" type="number" min="1" step="1" :disabled="isSubmitting" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="salaryGrade">
            <FormItem>
              <FormLabel>Salary Grade</FormLabel>
              <FormControl>
                <SearchSelect
                  v-bind="componentField"
                  :disabled="isSubmitting"
                  :options="salaryGradeOptions"
                  placeholder="None"
                  search-placeholder="Search salary grade..."
                  class="w-full"
                  @update:model-value="selectSalaryGrade"
                />
              </FormControl>
              <FormDescription>For government positions. Fills in the salary.</FormDescription>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="salaryStep">
            <FormItem>
              <FormLabel>Step</FormLabel>
              <FormControl>
                <SearchSelect
                  v-bind="componentField"
                  :disabled="isSubmitting || !hasSalaryGrade"
                  :options="salaryStepOptions"
                  placeholder="Select step"
                  class="w-full"
                  @update:model-value="selectSalaryStep"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="salary">
            <FormItem>
              <FormLabel>Salary</FormLabel>
              <FormControl>
                <SalaryInput v-bind="componentField" placeholder="15,000" :disabled="isSubmitting" :readonly="hasSalaryGrade" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="salaryRate">
            <FormItem>
              <FormLabel>Rate</FormLabel>
              <FormControl>
                <SearchSelect
                  v-bind="componentField"
                  :disabled="isSubmitting || hasSalaryGrade"
                  :options="salaryRateOptions"
                  placeholder="Select rate"
                  class="w-full"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="placeOfWork">
            <FormItem>
              <FormLabel>Place of Work</FormLabel>
              <FormControl>
                <Input v-bind="componentField" placeholder="e.g. San Francisco, Agusan del Sur" :disabled="isSubmitting" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>

        <FormField v-slot="{ componentField }" name="jobDescription">
          <FormItem>
            <FormLabel>Job Description</FormLabel>
            <FormControl>
              <Textarea v-bind="componentField" rows="3" placeholder="Duties and responsibilities" :disabled="isSubmitting" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </section>

      <Separator />

      <!-- Qualifications -->
      <section class="grid gap-4">
        <h2 class="text-base font-semibold">Qualifications</h2>
        <div class="grid gap-4 sm:grid-cols-2">
          <FormField v-for="field in qualificationFields" :key="field.name" v-slot="{ componentField }" :name="field.name">
            <FormItem>
              <FormLabel>{{ field.label }}</FormLabel>
              <FormControl>
                <Input v-bind="componentField" :placeholder="field.placeholder" :disabled="isSubmitting" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="workExperienceMonths">
            <FormItem>
              <FormLabel>Work Experience (months)</FormLabel>
              <FormControl>
                <Input v-bind="componentField" type="number" min="0" step="1" :disabled="isSubmitting" />
              </FormControl>
              <FormDescription>Use 0 if no experience is required.</FormDescription>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>

        <JobVacancyCourseFields :disabled="isSubmitting" />

        <FormField v-slot="{ componentField }" name="languages">
          <FormItem>
            <FormLabel>Languages / Dialects Spoken</FormLabel>
            <FormControl>
              <Input v-bind="componentField" placeholder="e.g. English, Filipino, Cebuano" :disabled="isSubmitting" />
            </FormControl>
            <FormDescription>Separate multiple entries with commas.</FormDescription>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="otherQualifications">
          <FormItem>
            <FormLabel>Other Qualifications</FormLabel>
            <FormControl>
              <Input v-bind="componentField" placeholder="e.g. Physically fit, Can work on shifts" :disabled="isSubmitting" />
            </FormControl>
            <FormDescription>Separate multiple entries with commas.</FormDescription>
            <FormMessage />
          </FormItem>
        </FormField>
      </section>

      <Separator />

      <!-- Skills (for applicant matching) -->
      <JobVacancySkillsField :disabled="isSubmitting" />

      <Separator />

      <!-- Inclusivity -->
      <section class="grid gap-4">
        <h2 class="text-base font-semibold">Inclusivity</h2>

        <FormField v-slot="{ value, handleChange }" name="acceptsReturningOfw">
          <FormItem class="flex flex-row items-center justify-between gap-4 rounded-md border p-3">
            <div class="space-y-0.5">
              <FormLabel>Open to Returning OFWs</FormLabel>
              <FormDescription>Overseas Filipino workers who have returned home.</FormDescription>
            </div>
            <FormControl>
              <Switch :model-value="value" :disabled="isSubmitting" @update:model-value="handleChange" />
            </FormControl>
          </FormItem>
        </FormField>

        <FormField v-slot="{ value, handleChange }" name="acceptsPwd">
          <FormItem class="flex flex-row items-center justify-between gap-4 rounded-md border p-3">
            <div class="space-y-0.5">
              <FormLabel>Open to Persons with Disability</FormLabel>
              <FormDescription>Specify which disabilities can be accommodated.</FormDescription>
            </div>
            <FormControl>
              <Switch :model-value="value" :disabled="isSubmitting" @update:model-value="handleChange" />
            </FormControl>
          </FormItem>
        </FormField>

        <div v-if="acceptsPwd" class="grid gap-3 rounded-md border border-dashed p-3">
          <p class="text-sm font-medium">Disabilities Accommodated</p>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div v-for="option in disabilityOptions" :key="option" class="flex items-center gap-2">
              <Checkbox
                :id="`pwd-${option}`"
                :model-value="formValues.pwdDisabilities?.includes(option) ?? false"
                :disabled="isSubmitting"
                @update:model-value="(checked) => toggleDisability(option, checked === true)"
              />
              <Label :for="`pwd-${option}`" class="font-normal">{{ option }}</Label>
            </div>
          </div>

          <FormField v-if="hasOtherDisability" v-slot="{ componentField }" name="pwdOtherDisability">
            <FormItem>
              <FormLabel>Other Disability</FormLabel>
              <FormControl>
                <Input v-bind="componentField" placeholder="Please specify" :disabled="isSubmitting" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>
      </section>

      <Separator />

      <!-- Posting -->
      <section class="grid gap-4 sm:grid-cols-3">
        <FormField v-slot="{ componentField }" name="postingDate">
          <FormItem>
            <FormLabel>Posting Date</FormLabel>
            <FormControl>
              <DatePickerField v-bind="componentField" :disabled="isSubmitting" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="validUntil">
          <FormItem>
            <FormLabel>Valid Until</FormLabel>
            <FormControl>
              <DatePickerField v-bind="componentField" :min="formValues.postingDate || undefined" :disabled="isSubmitting" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="status">
          <FormItem>
            <FormLabel>Status</FormLabel>
            <FormControl>
              <SearchSelect
                v-bind="componentField"
                :disabled="isSubmitting"
                :options="statusOptions"
                placeholder="Select status"
                class="w-full capitalize"
                content-class="capitalize"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </section>

      <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" :disabled="isSubmitting" @click="cancel">Cancel</Button>
        <Button type="submit" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
          {{ isSubmitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Add Vacancy' }}
        </Button>
      </div>
    </form>
  </div>
</template>
