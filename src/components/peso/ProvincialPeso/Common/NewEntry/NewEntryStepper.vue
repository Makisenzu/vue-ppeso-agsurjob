<script setup lang="ts">
// ApplicantNewEntry.vue and the public registration link page: a bar per step on phones, the numbered stepper from sm up
import { Check } from '@lucide/vue'
import { Stepper, StepperIndicator, StepperItem, StepperSeparator, StepperTitle, StepperTrigger } from '@/components/ui/stepper'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const { steps, currentStep, goToStep } = useApplicantNewEntryPageContext()
</script>

<template>
  <div>
    <ol class="grid auto-cols-fr grid-flow-col gap-2 pt-2 sm:hidden" aria-label="Steps">
      <li
        v-for="s in steps"
        :key="s.step"
        :aria-current="s.step === currentStep ? 'step' : undefined"
        class="border-t-3 pt-2 transition-colors"
        :class="s.step <= currentStep ? 'border-primary' : 'border-border'"
      >
        <span class="sr-only">{{ s.title }}</span>
      </li>
    </ol>
    <!-- Not linear: any step opens once step 1 is complete (goToStep) -->
    <Stepper :model-value="currentStep" :linear="false" class="flex w-full items-start gap-2 max-sm:hidden">
      <StepperItem
        v-for="(s, index) in steps"
        :key="s.step"
        :step="s.step"
        class="relative flex min-w-0 flex-1 flex-col items-center"
      >
        <StepperSeparator
          v-if="index !== steps.length - 1"
          class="absolute top-4 right-[calc(-50%+18px)] left-[calc(50%+18px)] h-0.5 rounded-full bg-border transition-colors duration-300 group-data-[state=completed]:bg-primary"
        />
        <StepperTrigger type="button" class="z-10 max-w-full cursor-pointer gap-1.5" @click="goToStep(s.step)">
          <StepperIndicator
            class="size-8 border border-border bg-background text-xs font-semibold text-muted-foreground transition-colors duration-300 group-data-[state=active]:border-primary group-data-[state=active]:ring-4 group-data-[state=active]:ring-primary/15 group-data-[state=completed]:border-primary group-data-[state=completed]:bg-primary group-data-[state=completed]:text-primary-foreground"
          >
            <Check v-if="s.step < currentStep" class="size-3.5 shrink-0" />
            <span v-else>{{ s.step }}</span>
          </StepperIndicator>
          <StepperTitle class="text-center text-xs font-medium text-balance whitespace-normal text-muted-foreground group-data-[state=active]:text-foreground">
            {{ s.title }}
          </StepperTitle>
        </StepperTrigger>
      </StepperItem>
    </Stepper>
  </div>
</template>
