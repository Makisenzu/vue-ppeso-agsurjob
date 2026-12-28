<script setup lang="ts">
import { Check, Loader2 } from '@lucide/vue'
import { useApplicantCompletion } from '@/composables/applicant/useApplicantCompletion'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from '@/components/ui/stepper'
import NsrpPersonalFields from '@/components/applicant/Profile/Nsrp/NsrpPersonalFields.vue'
import NsrpEducationFields from '@/components/applicant/Profile/Nsrp/NsrpEducationFields.vue'
import NsrpExperienceFields from '@/components/applicant/Profile/Nsrp/NsrpExperienceFields.vue'
import NsrpPreferenceFields from '@/components/applicant/Profile/Nsrp/NsrpPreferenceFields.vue'

const {
  steps,
  currentStep,
  reachedStep,
  currentStepKey,
  currentStepMeta,
  isLastStep,
  prevStep,
  goToStep,
  saveAndContinue,
  record,
  isLoading,
  isSubmitting,
} = useApplicantCompletion()
</script>

<template>
  <!--
    Same layout as the sign-up page (SignupForm.vue), plus a stepper: the step's name as the title and sections
    split by lines, no card. Phones: 44px inputs, 16px select text (no iOS zoom) and a sticky action bar.
  -->
  <div
    class="mx-auto w-full max-w-4xl sm:py-6 **:data-[slot=native-select-wrapper]:w-full!
      max-sm:[&_input:not([type=checkbox])]:h-11 max-sm:[&_[data-slot=select-trigger]]:h-11! max-sm:[&_[data-slot=select-trigger]]:text-base
      max-sm:[&_button[aria-haspopup=listbox]]:h-11! max-sm:[&_button[aria-haspopup=listbox]]:text-base
      max-sm:[&_button[data-slot=form-control]:not([role=checkbox],[role=switch])]:h-11! max-sm:[&_button[data-slot=form-control]:not([role=checkbox],[role=switch])]:text-base"
  >
    <!-- ─── Progress: a bar per step on phones, the numbered stepper from sm up ─── -->
    <ol class="grid auto-cols-fr grid-flow-col gap-2 pt-2 sm:hidden" aria-label="Steps">
      <li
        v-for="(step, index) in steps"
        :key="step.key"
        :aria-current="index === currentStep ? 'step' : undefined"
        class="border-t-3 pt-2 transition-colors"
        :class="index <= currentStep ? 'border-primary' : 'border-border'"
      >
        <span class="sr-only">{{ step.title }}</span>
      </li>
    </ol>
    <Stepper :model-value="currentStep + 1" class="flex w-full items-start gap-2 max-sm:hidden">
      <StepperItem
        v-for="(step, index) in steps"
        :key="step.key"
        :step="index + 1"
        :disabled="index > reachedStep + 1"
        class="relative flex flex-1 flex-col items-center"
      >
        <StepperSeparator
          v-if="index !== steps.length - 1"
          class="absolute left-[calc(50%+14px)] right-[calc(-50%+14px)] top-4 h-0.5 rounded-full bg-border transition-colors duration-300 group-data-[state=completed]:bg-primary sm:left-[calc(50%+18px)] sm:right-[calc(-50%+18px)]"
        />
        <StepperTrigger class="z-10 gap-1.5" @click="goToStep(index)">
          <StepperIndicator
            class="size-7 border border-border bg-background text-xs font-semibold text-muted-foreground transition-colors duration-300 group-data-[state=active]:border-primary group-data-[state=active]:ring-4 group-data-[state=active]:ring-primary/15 group-data-[state=completed]:border-primary group-data-[state=completed]:bg-primary group-data-[state=completed]:text-primary-foreground sm:size-8"
          >
            <Check v-if="index < currentStep" class="size-3.5 shrink-0" />
            <span v-else>{{ index + 1 }}</span>
          </StepperIndicator>
          <StepperTitle class="hidden text-xs font-medium text-muted-foreground sm:block group-data-[state=active]:text-foreground">
            {{ step.title }}
          </StepperTitle>
        </StepperTrigger>
      </StepperItem>
    </Stepper>

    <header class="mt-4 mb-8 space-y-1 sm:mt-10">
      <h1 class="text-xs font-medium text-muted-foreground sm:text-sm">Complete your NSRP profile</h1>
      <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ currentStepMeta.title }}</h2>
      <p v-if="currentStep === 0" class="text-sm text-muted-foreground">
        Finish this to search jobs and apply to programs. Your answers are saved after every step.
      </p>
    </header>

    <!-- Loading -->
    <Skeleton v-if="isLoading" class="h-144 w-full rounded-xl" />

    <form v-else @submit.prevent="saveAndContinue">
      <!-- Re-keyed per step so each step fades in -->
      <div :key="currentStepKey" class="animate-in fade-in duration-300 motion-reduce:animate-none">
        <!-- Field sections are shared with the profile page editor (components/applicant/Profile/Nsrp) -->
        <NsrpPersonalFields
          v-if="currentStepKey === 'personal'"
          :about-description="
            record ? 'Details not yet on your record.' : 'We could not find your applicant record, so please confirm these details.'
          "
        />
        <NsrpEducationFields v-else-if="currentStepKey === 'education'" />
        <NsrpExperienceFields v-else-if="currentStepKey === 'experience'" />
        <NsrpPreferenceFields v-else />
      </div>

      <!-- ─── Actions (sticky on phones, inline on desktop) ─── -->
      <div
        class="sticky bottom-0 z-20 -mx-4 flex gap-3 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]
          sm:static sm:z-auto sm:mx-0 sm:px-0 sm:py-6"
      >
        <Button
          v-if="currentStep > 0"
          type="button"
          variant="outline"
          class="h-11 px-5 sm:h-9 sm:px-4"
          :disabled="isSubmitting"
          @click="prevStep"
        >
          Back
        </Button>
        <Button type="submit" class="ml-auto h-11 px-6 text-base max-sm:flex-1 sm:h-9 sm:text-sm" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="size-4 shrink-0 animate-spin" />
          {{ isSubmitting ? 'Saving...' : isLastStep ? 'Finish' : 'Save and continue' }}
        </Button>
      </div>
    </form>
  </div>
</template>
