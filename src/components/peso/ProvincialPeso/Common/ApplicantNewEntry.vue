<script setup lang="ts">
import {
  Loader2,
  AlertTriangle,
  Link2,
  UserPlus,
} from '@lucide/vue'
import { Button } from '@/components/ui/button'
import type {
  ApplicantInsert,
} from '@/types/peso/provincialPeso/applicantEntry'
import { useApplicantNewEntryPage } from '@/composables/peso/provincialPeso/useApplicantNewEntryPage'
import { provideApplicantNewEntryPage } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'
import NewEntryStepper from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryStepper.vue'
import NewEntryPersonalStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryPersonalStep.vue'
import NewEntryEmploymentStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryEmploymentStep.vue'
import NewEntryEducationStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryEducationStep.vue'
import NewEntryWorkStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryWorkStep.vue'
import NewEntrySkillsStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntrySkillsStep.vue'
import NewEntryPreferencesStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryPreferencesStep.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import { FORM_PAGE_CLASS } from '@/helpers/common/formLayoutHelper'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const props = defineProps<{
  isSubmitting?: boolean
}>()

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'submit', payload: ApplicantInsert): void
}>()

const page = useApplicantNewEntryPage({ props, emit })
// The step components (NewEntry/*.vue) read and edit the same form
provideApplicantNewEntryPage(page)

const {
  isFormSubmitting,
  handleCancel,
  handleSubmit,
  currentStep,
  currentStepTitle,
  isLastStep,
  nextStep,
  prevStep,
  duplicateMatch,
  isDuplicateModalOpen,
  firstName,
  surname,
  programOptions,
  duplicateAction,
  duplicateProgram,
  confirmDuplicateResolution,
  canConfirmDuplicate,
  confirmDuplicateLabel,
  isDuplicateReferral,
  showDuplicateTarget,
  canCreateDuplicate,
  duplicateTarget,
  duplicateTargetOptions,
  isCheckingDuplicate,
} = page
</script>

<template>
  <!-- Standard form page (DESIGN.md 12.1), for the PPESO and MPESO -->
  <div class="sm:py-6" :class="FORM_PAGE_CLASS">
    <NewEntryStepper />

    <header class="mt-4 mb-8 space-y-1 sm:mt-10">
      <h1 class="text-xs font-medium text-muted-foreground sm:text-sm">Register New Jobseeker</h1>
      <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ currentStepTitle }}</h2>
    </header>

    <NewEntryPersonalStep />
    <NewEntryEmploymentStep />
    <NewEntryEducationStep />
    <NewEntryWorkStep />
    <NewEntrySkillsStep />
    <NewEntryPreferencesStep />

    <!-- ─── Actions (sticky on phones). Staff can save from any step once step 1 is complete ─── -->
    <div
      class="sticky bottom-0 z-20 -mx-4 flex gap-3 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]
        sm:static sm:z-auto sm:mx-0 sm:px-0 sm:py-6"
    >
      <Button v-if="currentStep === 1" variant="outline" class="h-11 sm:h-9" @click="handleCancel">Cancel</Button>
      <Button v-else variant="outline" class="h-11 sm:h-9" @click="prevStep">Back</Button>
      <Button
        :variant="isLastStep ? 'default' : 'outline'"
        class="ml-auto h-11 sm:h-9"
        :class="isLastStep && 'px-6 max-sm:flex-1 max-sm:text-base'"
        :disabled="isFormSubmitting"
        @click="handleSubmit"
      >
        <Loader2 v-if="isFormSubmitting" class="size-4 shrink-0 animate-spin" />
        {{ isFormSubmitting ? 'Saving...' : 'Save & Register' }}
      </Button>
      <Button v-if="!isLastStep" class="h-11 px-6 max-sm:flex-1 max-sm:text-base sm:h-9" :disabled="isCheckingDuplicate" @click="nextStep">
        <Loader2 v-if="isCheckingDuplicate" class="size-4 shrink-0 animate-spin" />
        {{ isCheckingDuplicate ? 'Checking...' : 'Next' }}
      </Button>
    </div>

    <!-- ─── Existing Applicant Match Modal (shadcn Dialog) ─── -->
    <Dialog v-model:open="isDuplicateModalOpen">
      <DialogContent class="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div class="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <AlertTriangle class="h-5 w-5 shrink-0" />
            <DialogTitle class="text-base font-semibold">Existing Applicant Record Found</DialogTitle>
          </div>
          <DialogDescription class="text-xs">
            An applicant matching <strong class="text-foreground">{{ firstName }} {{ surname }}</strong> already exists.
          </DialogDescription>
        </DialogHeader>

        <div v-if="duplicateMatch" class="space-y-3 py-2 text-xs">
          <!-- Existing Record Details Card -->
          <div class="rounded-lg border bg-muted/30 p-3 space-y-2">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-foreground">
                {{ duplicateMatch.existingApplicant.surname }}, {{ duplicateMatch.existingApplicant.first_name }} {{ duplicateMatch.existingApplicant.middle_name || '' }}
              </span>
              <Badge variant="outline" class="text-[10px]">
                {{ duplicateMatch.confidence === 'exact' ? 'Exact Match' : duplicateMatch.confidence === 'high' ? 'High Match' : 'Possible Match' }}
              </Badge>
            </div>
            <div class="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
              <div>
                <span>DOB:</span> <strong class="text-foreground">{{ formatDisplayDate(duplicateMatch.existingApplicant.date_of_birth, 'N/A') }}</strong>
              </div>
              <div>
                <span>Sex:</span> <strong class="text-foreground">{{ duplicateMatch.existingApplicant.sex || 'N/A' }}</strong>
              </div>
              <div class="col-span-2">
                <span>Existing Programs:</span>
                <div class="flex flex-wrap gap-1 mt-1">
                  <template v-if="duplicateMatch.existingPrograms?.length">
                    <Badge v-for="p in duplicateMatch.existingPrograms" :key="p" variant="secondary" class="text-[10px] py-0">
                      {{ p }}
                    </Badge>
                  </template>
                  <span v-else class="italic text-[10px]">None</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Action Chooser -->
          <div class="space-y-2 pt-1">
            <label class="font-semibold text-xs text-foreground block">Select Action:</label>

            <!-- Option 1: Link to program -->
            <label
              :class="[
                'flex flex-col p-3 rounded-lg border-2 cursor-pointer transition-colors space-y-2',
                duplicateAction === 'link_program' ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/30',
              ]"
            >
              <div class="flex items-start gap-2">
                <input
                  type="radio"
                  name="applicant-duplicate-action"
                  value="link_program"
                  v-model="duplicateAction"
                  class="mt-0.5 text-primary"
                />
                <div>
                  <span class="font-semibold text-xs text-foreground flex items-center gap-1.5">
                    <Link2 class="h-3.5 w-3.5 text-primary" />
                    {{ isDuplicateReferral ? 'Refer Existing Applicant' : 'Link Existing Applicant to Program' }}
                    <Badge variant="outline" class="text-[9px] py-0 px-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                      Recommended
                    </Badge>
                  </span>
                  <p v-if="!isDuplicateReferral" class="text-[11px] text-muted-foreground">
                    Adds them to the program using their existing record.
                  </p>
                </div>
              </div>

              <!-- Program Selector -->
              <div v-if="duplicateAction === 'link_program'" class="pl-6 pt-1 flex items-center gap-2" @click.stop>
                <span class="w-[87px] shrink-0 text-[11px] font-medium text-foreground whitespace-nowrap">Target Program:</span>
                <div class="min-w-0 max-w-48 flex-1">
                  <SearchSelect
                    v-model="duplicateProgram"
                    :options="programOptions"
                    placeholder="Select program"
                    class="h-8 w-full text-xs"
                  />
                </div>
              </div>
              <div
                v-if="duplicateAction === 'link_program' && showDuplicateTarget"
                class="pl-6 flex items-center gap-2"
                @click.stop
              >
                <span class="w-[87px] shrink-0 text-[11px] font-medium text-foreground whitespace-nowrap">Handled by:</span>
                <div class="min-w-0 max-w-48 flex-1">
                  <SearchSelect v-model="duplicateTarget" :options="duplicateTargetOptions" class="h-8 w-full text-xs" />
                </div>
              </div>
            </label>

            <!-- Option 2: Create new anyway -->
            <label
              v-if="canCreateDuplicate"
              :class="[
                'flex items-start gap-2 p-3 rounded-lg border-2 cursor-pointer transition-colors',
                duplicateAction === 'create_new' ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/30',
              ]"
            >
              <input
                type="radio"
                name="applicant-duplicate-action"
                value="create_new"
                v-model="duplicateAction"
                class="mt-0.5 text-primary"
              />
              <div>
                <span class="font-semibold text-xs text-foreground flex items-center gap-1.5">
                  <UserPlus class="h-3.5 w-3.5 text-muted-foreground" />
                  Create New Master Profile Anyway
                </span>
                <p class="text-[11px] text-muted-foreground">
                  Creates a new record. Only for a different person with the same name.
                </p>
              </div>
            </label>
          </div>
        </div>

        <DialogFooter class="gap-2 sm:gap-0">
          <Button variant="outline" size="sm" class="text-xs cursor-pointer" @click="isDuplicateModalOpen = false">
            Cancel
          </Button>
          <Button size="sm" class="text-xs font-semibold cursor-pointer" :disabled="!canConfirmDuplicate" @click="confirmDuplicateResolution">
            {{ confirmDuplicateLabel }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
