<script setup lang="ts">
import { ArrowLeft, ArrowRight, CheckCircle2, Link2Off, Loader2, Phone, Send, UserPlus } from '@lucide/vue'
import CaptchaWidget from '@/components/CaptchaWidget.vue'
import NewEntryStepper from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryStepper.vue'
import NewEntryPersonalStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryPersonalStep.vue'
import NewEntryEmploymentStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryEmploymentStep.vue'
import NewEntryEducationStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryEducationStep.vue'
import NewEntryWorkStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryWorkStep.vue'
import NewEntrySkillsStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntrySkillsStep.vue'
import NewEntryPreferencesStep from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryPreferencesStep.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { provideApplicantNewEntryPage } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'
import { useLinkRegistration } from '@/composables/landing/useLinkRegistration'

const {
  page,
  link,
  isLoadingLink,
  linkError,
  isSubmitted,
  sent,
  officeLabel,
  sendError,
  consent,
  website,
  isCaptchaEnabled,
  captchaToken,
  captchaResetKey,
  registerAnother,
  currentStepTitle,
  progressPercent,
} = useLinkRegistration()
// The step components read and edit the same form
provideApplicantNewEntryPage(page)

const { steps, currentStep, nextStep, prevStep, handleSubmit, isFormSubmitting } = page
</script>

<template>
  <div>
    <!-- Public registration link (migration 170), inside RegistrationLinkLayout. Keep this comment inside the
         root: a single element root keeps route transitions working -->
    <main id="main" class="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
      <div v-if="isLoadingLink" class="flex flex-col gap-3">
        <Skeleton class="h-9 w-72" />
        <Skeleton class="h-5 w-56" />
        <Skeleton class="mt-6 h-96 w-full rounded-xl" />
      </div>

      <Empty v-else-if="linkError || !link" class="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Link2Off /></EmptyMedia>
          <EmptyTitle>Link not found</EmptyTitle>
          <EmptyDescription>{{ linkError || 'Ask the PESO office for the right link.' }}</EmptyDescription>
        </EmptyHeader>
      </Empty>

      <Empty v-else-if="!link.isOpen" class="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Link2Off /></EmptyMedia>
          <EmptyTitle>This link is closed</EmptyTitle>
          <EmptyDescription>Ask {{ officeLabel }} for a new link, or register at their office.</EmptyDescription>
        </EmptyHeader>
      </Empty>

      <section
        v-else-if="isSubmitted"
        class="mx-auto flex w-full max-w-lg flex-col items-center gap-6 py-2 text-center sm:gap-8 sm:py-8"
        aria-live="polite"
      >
        <div class="flex size-16 items-center justify-center rounded-full bg-success/10 ring-8 ring-success/5 sm:size-20">
          <CheckCircle2 class="size-8 text-success sm:size-10" />
        </div>

        <div class="flex flex-col gap-2">
          <h1 class="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            {{ sent?.firstName ? `Thank you, ${sent.firstName}!` : 'Form sent' }}
          </h1>
          <p class="text-pretty text-muted-foreground">Your registration was sent to {{ officeLabel }}.</p>
        </div>

        <Card class="w-full gap-0 py-0 text-left">
          <CardContent class="p-0">
            <h2 class="border-b px-4 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-5">
              What happens next
            </h2>
            <ol class="divide-y">
              <li class="flex gap-3 px-4 py-4 sm:px-5">
                <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">1</span>
                <div class="flex flex-col gap-0.5">
                  <span class="text-sm font-medium">{{ officeLabel }} reviews your form</span>
                  <span class="text-sm text-muted-foreground">Staff check your details before adding you to the registry.</span>
                </div>
              </li>
              <li class="flex gap-3 px-4 py-4 sm:px-5">
                <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">2</span>
                <div class="flex min-w-0 flex-col gap-0.5">
                  <span class="text-sm font-medium">They may call you</span>
                  <span v-if="sent?.contactNumber" class="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Phone class="size-3.5 shrink-0" />
                    <span class="font-mono tabular-nums">{{ sent.contactNumber }}</span>
                  </span>
                  <span v-else class="text-sm text-muted-foreground">On the contact number you gave.</span>
                </div>
              </li>
              <li class="flex gap-3 px-4 py-4 sm:px-5">
                <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">3</span>
                <div class="flex flex-col gap-0.5">
                  <span class="text-sm font-medium">You join the jobseeker registry</span>
                  <span class="text-sm text-muted-foreground">The office can then refer you to job openings and programs.</span>
                </div>
              </li>
            </ol>
          </CardContent>
        </Card>

        <p class="text-pretty text-xs text-muted-foreground">
          Gave a wrong detail? Tell {{ officeLabel }} when they call, or visit their office.
        </p>

        <Button variant="outline" class="h-11 w-full cursor-pointer sm:h-9 sm:w-auto" @click="registerAnother">
          <UserPlus class="size-4 shrink-0" />
          Register another person
        </Button>
      </section>

      <div v-else class="flex flex-col gap-4 sm:gap-6">
        <header>
          <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Jobseeker Registration</h1>
        </header>

        <!-- Phones and tablets: the open step and progress, instead of the full step list -->
        <div class="flex flex-col gap-2 lg:hidden">
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-sm font-semibold">{{ currentStepTitle }}</span>
            <span class="shrink-0 text-xs text-muted-foreground tabular-nums">Step {{ currentStep }} of {{ steps.length }}</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div class="h-full rounded-full bg-primary transition-all duration-300" :style="{ width: `${progressPercent}%` }" />
          </div>
        </div>

        <div class="link-registration-form grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div class="hidden lg:contents">
            <NewEntryStepper />
          </div>

          <div class="space-y-6 lg:col-span-8 xl:col-span-9">
            <NewEntryPersonalStep />
            <NewEntryEmploymentStep />
            <NewEntryEducationStep />
            <NewEntryWorkStep />
            <NewEntrySkillsStep />
            <NewEntryPreferencesStep />

            <!-- Consent, security check and the hidden field, before sending -->
            <Card v-show="currentStep === steps.length" class="border shadow-xs">
              <CardContent class="flex flex-col gap-4 text-sm">
                <label class="flex cursor-pointer items-start gap-3">
                  <Checkbox v-model="consent" class="mt-0.5" />
                  <span>
                    I agree that the PESO may collect and use the information above to register me as a jobseeker,
                    as described in the
                    <RouterLink :to="{ name: 'privacy-notice' }" class="font-medium text-primary underline underline-offset-4">
                      Privacy Notice</RouterLink>.
                  </span>
                </label>
                <CaptchaWidget :key="captchaResetKey" v-model="captchaToken" />
                <p v-if="sendError" role="alert" class="text-sm text-destructive">{{ sendError }}</p>
                <p v-else-if="!isCaptchaEnabled" class="text-xs text-destructive">
                  Online registration is not set up yet. Please register at the PESO office.
                </p>
                <!-- Not for people: left empty by anyone who fills in the form on screen -->
                <div class="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
                  <label for="reg-website">Website</label>
                  <input id="reg-website" v-model="website" type="text" name="website" tabindex="-1" autocomplete="off" />
                </div>
              </CardContent>
            </Card>

            <!-- Phones: stays at the bottom of the screen while scrolling a step -->
            <div
              class="sticky bottom-0 z-30 -mx-4 flex items-center justify-between gap-3 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:pt-2 sm:backdrop-blur-none"
            >
              <Button
                variant="outline"
                class="h-11 cursor-pointer gap-1.5 text-sm sm:h-9 sm:text-xs"
                :disabled="currentStep === 1"
                @click="prevStep"
              >
                <ArrowLeft class="size-4 sm:size-3.5" />
                <span class="sm:hidden">Back</span>
                <span class="hidden sm:inline">Previous Step</span>
              </Button>
              <Button
                v-if="currentStep < steps.length"
                class="h-11 flex-1 cursor-pointer gap-1.5 text-sm font-semibold shadow-xs sm:h-9 sm:flex-none sm:text-xs"
                @click="nextStep"
              >
                <span>Next Step</span>
                <ArrowRight class="size-4 sm:size-3.5" />
              </Button>
              <Button
                v-else
                class="h-11 flex-1 cursor-pointer gap-1.5 text-sm font-semibold shadow-xs sm:h-9 sm:flex-none sm:text-xs"
                :disabled="isFormSubmitting || !consent"
                @click="handleSubmit"
              >
                <Loader2 v-if="isFormSubmitting" class="size-4 animate-spin" />
                <Send v-else class="size-4" />
                <span>Send Registration</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Phones only, this page only (the office's Entry of Applicants form keeps its compact look):
   16px text so iPhones don't zoom into a field on tap, and fields and buttons big enough to tap */
@media (width < 40rem) {
  .link-registration-form :deep(input:not([type='checkbox']):not([type='radio']):not([type='hidden'])),
  .link-registration-form :deep(textarea),
  .link-registration-form :deep(select) {
    min-height: 2.75rem;
    font-size: 16px;
  }
  .link-registration-form :deep([data-slot='select-trigger']),
  .link-registration-form :deep([role='combobox']) {
    min-height: 2.75rem;
  }
  .link-registration-form :deep(input[type='checkbox']) {
    width: 1.25rem;
    height: 1.25rem;
    flex-shrink: 0;
  }
  .link-registration-form :deep(label:has(input[type='checkbox'])) {
    min-height: 2.75rem;
  }
  .link-registration-form :deep(svg) {
    flex-shrink: 0;
  }
  /* The dropdowns (pickers, year), as tall as the text fields */
  .link-registration-form :deep(button:is(.w-full, .h-8, .h-9)) {
    min-height: 2.75rem;
    font-size: 0.875rem;
  }
  .link-registration-form :deep(button.h-7) {
    min-height: 2.5rem;
  }
  .link-registration-form :deep(button.h-6.w-6) {
    width: 2.5rem;
    height: 2.5rem;
  }
  .link-registration-form :deep(.text-\[11px\]) {
    font-size: 0.8125rem;
  }
}
</style>
