<script setup lang="ts">
import { ArrowLeft, CheckCircle2, ChevronRight, FileText, Link2Off, Loader2, Send, UserPlus } from '@lucide/vue'
import CaptchaWidget from '@/components/CaptchaWidget.vue'
import NsrpForm2Fields from '@/components/NsrpForm2Fields.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useCompanyLinkRegistration } from '@/composables/landing/useCompanyLinkRegistration'

const {
  link,
  isLoadingLink,
  linkError,
  officeLabel,
  view,
  openForm,
  backToChoice,
  signupRoute,
  sentName,
  sendError,
  isSending,
  consent,
  website,
  isCaptchaEnabled,
  captchaToken,
  captchaResetKey,
  send,
} = useCompanyLinkRegistration()

const CHOICE =
  'flex w-full cursor-pointer items-center gap-4 rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-5'
</script>

<template>
  <div>
    <!-- Public company link (migration 184), inside RegistrationLinkLayout. Keep this comment inside the root: a
         single element root keeps route transitions working -->
    <main id="main" class="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-12">
      <div v-if="isLoadingLink" class="flex flex-col gap-3">
        <Skeleton class="h-9 w-72" />
        <Skeleton class="mt-4 h-24 w-full rounded-xl" />
        <Skeleton class="h-24 w-full rounded-xl" />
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

      <!-- With or without an account -->
      <div v-else-if="view === 'choose'" class="flex flex-col gap-6">
        <header class="space-y-1">
          <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Company Registration</h1>
          <p class="text-sm text-muted-foreground">{{ officeLabel }}</p>
        </header>
        <div class="flex flex-col gap-3">
          <button type="button" :class="CHOICE" @click="openForm">
            <span class="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileText class="size-5" /></span>
            <span class="min-w-0 flex-1">
              <span class="block font-semibold">Fill in the form only</span>
              <span class="block text-sm text-muted-foreground">No account. PESO posts your job openings for you.</span>
            </span>
            <ChevronRight class="size-5 shrink-0 text-muted-foreground" />
          </button>
          <AppLink :to="signupRoute" :class="CHOICE">
            <span class="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><UserPlus class="size-5" /></span>
            <span class="min-w-0 flex-1">
              <span class="block font-semibold">Create a company account</span>
              <span class="block text-sm text-muted-foreground">Post job openings and review applicants yourself.</span>
            </span>
            <ChevronRight class="size-5 shrink-0 text-muted-foreground" />
          </AppLink>
        </div>
      </div>

      <section v-else-if="view === 'sent'" class="mx-auto flex max-w-lg flex-col items-center gap-6 py-8 text-center" aria-live="polite">
        <div class="flex size-16 items-center justify-center rounded-full bg-success/10 ring-8 ring-success/5 sm:size-20">
          <CheckCircle2 class="size-8 text-success sm:size-10" />
        </div>
        <div class="flex flex-col gap-2">
          <h1 class="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Form sent</h1>
          <p class="text-pretty text-muted-foreground">
            {{ officeLabel }} will review the registration of {{ sentName }} and may call your contact person.
          </p>
        </div>
      </section>

      <form v-else class="flex flex-col gap-6" @submit.prevent="send">
        <div>
          <Button type="button" variant="ghost" size="sm" class="-ml-2" @click="backToChoice">
            <ArrowLeft class="size-4" />
            Back
          </Button>
          <h1 class="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">NSRP Form 2</h1>
        </div>

        <!-- 16px text on phones, so iPhones don't zoom into a field on tap -->
        <div class="max-sm:**:data-[slot=input]:h-11 max-sm:**:data-[slot=input]:text-base">
          <NsrpForm2Fields :disabled="isSending" />
        </div>

        <Card>
          <CardContent class="flex flex-col gap-4 text-sm">
            <label class="flex cursor-pointer items-start gap-3">
              <Checkbox v-model="consent" class="mt-0.5" />
              <span>
                I agree that the PESO may collect and use the information above to register this company, as described
                in the
                <RouterLink :to="{ name: 'privacy-notice' }" target="_blank" class="font-medium text-primary underline underline-offset-4">
                  Privacy Notice</RouterLink>.
              </span>
            </label>
            <CaptchaWidget :key="captchaResetKey" v-model="captchaToken" />
            <p v-if="sendError" role="alert" class="text-destructive">{{ sendError }}</p>
            <p v-else-if="!isCaptchaEnabled" class="text-xs text-destructive">
              Online registration is not set up yet. Please register at the PESO office.
            </p>
            <!-- Not for people: left empty by anyone who fills in the form on screen -->
            <div class="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
              <label for="company-website">Website</label>
              <input id="company-website" v-model="website" type="text" name="website" tabindex="-1" autocomplete="off" />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" class="h-11 w-full sm:h-9 sm:w-auto sm:self-end" :disabled="isSending || !consent">
          <Loader2 v-if="isSending" class="size-4 animate-spin" />
          <Send v-else class="size-4" />
          Send Registration
        </Button>
      </form>
    </main>
  </div>
</template>
