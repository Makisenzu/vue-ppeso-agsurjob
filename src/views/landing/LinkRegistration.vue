<script setup lang="ts">
import { CheckCircle2, Link2Off, Loader2, Phone, UserPlus } from '@lucide/vue'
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
import { FORM_PAGE_CLASS } from '@/helpers/common/formLayoutHelper'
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
} = useLinkRegistration()
// The step components read and edit the same form
provideApplicantNewEntryPage(page)

const { currentStep, currentStepTitle, isLastStep, nextStep, prevStep, handleSubmit, isFormSubmitting } = page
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

      <!-- Standard form page (DESIGN.md 12.1), same steps as the office's Register New Jobseeker -->
      <div v-else :class="FORM_PAGE_CLASS">
        <NewEntryStepper />

        <header class="mt-4 mb-8 space-y-1 sm:mt-10">
          <h1 class="text-xs font-medium text-muted-foreground sm:text-sm">Jobseeker Registration</h1>
          <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ currentStepTitle }}</h2>
        </header>

        <NewEntryPersonalStep />
        <NewEntryEmploymentStep />
        <NewEntryEducationStep />
        <NewEntryWorkStep />
        <NewEntrySkillsStep />
        <NewEntryPreferencesStep />

        <!-- Consent, security check and the hidden field, before sending -->
        <div v-show="isLastStep" class="flex flex-col gap-4 border-t pt-8 pb-10 text-sm">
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
        </div>

        <div
          class="sticky bottom-0 z-20 -mx-4 flex gap-3 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]
            sm:static sm:z-auto sm:mx-0 sm:px-0 sm:py-6"
        >
          <Button v-if="currentStep > 1" variant="outline" class="h-11 px-5 sm:h-9 sm:px-4" @click="prevStep">Back</Button>
          <Button v-if="!isLastStep" class="ml-auto h-11 px-6 max-sm:flex-1 max-sm:text-base sm:h-9" @click="nextStep">Next</Button>
          <Button
            v-else
            class="ml-auto h-11 px-6 max-sm:flex-1 max-sm:text-base sm:h-9"
            :disabled="isFormSubmitting || !consent"
            @click="handleSubmit"
          >
            <Loader2 v-if="isFormSubmitting" class="size-4 shrink-0 animate-spin" />
            {{ isFormSubmitting ? 'Sending...' : 'Send Registration' }}
          </Button>
        </div>
      </div>
    </main>
  </div>
</template>
