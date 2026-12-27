<script setup lang="ts">
import LandingFooter from '@/components/landing/LandingFooter.vue'
import LandingHeader from '@/components/landing/LandingHeader.vue'
import PrivacyNoticeContent from '@/components/PrivacyNoticeContent.vue'
import { Separator } from '@/components/ui/separator'
import { usePrivacyNotice } from '@/composables/landing/usePrivacyNotice'

const { effectiveOn } = usePrivacyNotice()
</script>

<template>
  <div class="min-h-dvh bg-background font-sans text-foreground">
    <!-- Public Privacy Notice (RA 10173) by its own address, e.g. opened in a new tab; links in the app open the modal.
         Keep this comment inside the root: App.vue's out-in <transition> needs a single element root -->
    <LandingHeader />
    <main id="main" class="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <header class="flex flex-col gap-3">
        <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Privacy Notice</h1>
        <p class="text-sm text-muted-foreground">Effective {{ effectiveOn }}</p>
        <p class="text-base text-muted-foreground">How AGSURJOBS collects, uses and protects your personal information.</p>
      </header>

      <Separator class="my-8" />

      <PrivacyNoticeContent />
    </main>
    <LandingFooter />
  </div>
</template>
