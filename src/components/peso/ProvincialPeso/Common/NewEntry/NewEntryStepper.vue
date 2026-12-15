<script setup lang="ts">
// ApplicantNewEntry.vue and the public registration link page: the steps on the left, with progress
import { Check } from '@lucide/vue'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const { steps, currentStep, goToStep } = useApplicantNewEntryPageContext()
</script>

<template>
  <!-- ─── Left Column: Vertical Stepper Navigation (Sticky) ─── -->
  <div class="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20 z-10">
    <div class="bg-transparent p-2 sm:p-3">
      <!-- Step Counter / Title -->
      <div class="flex items-center justify-between mb-6 px-1">
        <span class="text-sm font-bold tracking-tight text-foreground">Registration Steps</span>
        <span class="text-xs font-mono text-muted-foreground">
          Step {{ currentStep }} of {{ steps.length }}
        </span>
      </div>

      <!-- Vertical Stepper with Semantic Tokens -->
      <div class="flex flex-col w-full">
        <div
          v-for="(s, idx) in steps"
          :key="s.step"
          class="flex items-start gap-3.5 group cursor-pointer select-none"
          @click="goToStep(s.step)"
        >
          <!-- Left: Indicator & Connecting Line -->
          <div class="flex flex-col items-center self-stretch shrink-0">
            <!-- Node Circle Indicator: ACTIVE STATE -->
            <div
              v-if="currentStep === s.step"
              class="size-8 rounded-full border-2 border-primary bg-primary/10 flex items-center justify-center shrink-0 shadow-xs ring-4 ring-primary/15 transition-all"
            >
              <div class="size-3 rounded-full bg-primary" />
            </div>

            <!-- COMPLETED STATE: Primary badge with check icon -->
            <div
              v-else-if="currentStep > s.step"
              class="size-8 rounded-full border border-primary bg-primary flex items-center justify-center text-primary-foreground shadow-xs shrink-0 transition-all"
            >
              <Check class="size-3.5 stroke-3" />
            </div>

            <!-- PENDING / INACTIVE STATE -->
            <div
              v-else
              class="size-8 rounded-full border border-border bg-muted/40 flex items-center justify-center shrink-0 transition-colors group-hover:border-foreground/30"
            >
              <div class="size-1.5 rounded-full bg-muted-foreground/60" />
            </div>

            <!-- Vertical Connecting Line -->
            <div
              v-if="idx < steps.length - 1"
              class="w-0.5 flex-1 min-h-10 my-1 transition-colors duration-200"
              :class="currentStep > s.step ? 'bg-primary' : 'bg-border'"
            />
          </div>

          <!-- Right: Title & Description -->
          <div class="pt-0.5 pb-6 text-left flex-1 min-w-0">
            <h3
              class="text-sm tracking-tight transition-colors"
              :class="
                currentStep === s.step
                  ? 'text-primary font-bold'
                  : 'text-foreground font-semibold group-hover:text-foreground/90'
              "
            >
              {{ s.title }}
            </h3>
            <p
              class="text-xs leading-relaxed mt-1"
              :class="currentStep === s.step ? 'text-foreground/80' : 'text-muted-foreground'"
            >
              {{ s.description }}
            </p>
          </div>
        </div>
      </div>

      <!-- Quick Form Progress Footer -->
      <div class="mt-2 pt-2 text-[11px] text-muted-foreground space-y-1.5 px-1">
        <div class="flex items-center justify-between">
          <span>Progress</span>
          <span class="font-mono font-semibold text-foreground">
            {{ Math.round((currentStep / steps.length) * 100) }}%
          </span>
        </div>
        <div class="h-1.5 w-full bg-muted rounded-full overflow-hidden">
          <div
            class="h-full bg-primary transition-all duration-300 rounded-full"
            :style="{ width: `${(currentStep / steps.length) * 100}%` }"
          />
        </div>
      </div>
    </div>
  </div>
</template>
