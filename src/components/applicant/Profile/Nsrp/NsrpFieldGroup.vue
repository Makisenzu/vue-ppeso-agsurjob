<script setup lang="ts">
/**
 * One group of NSRP fields. In a form page (FORM_PAGE_CLASS) its heading sits on the left and its fields on the right,
 * stacked when the form is narrow, like the sign-up page; `flat` (the profile editor) keeps them stacked.
 */
defineProps<{
  title: string
  description?: string
  flat?: boolean
  contentClass?: string
}>()
</script>

<template>
  <section :class="flat ? 'space-y-5 sm:space-y-4' : 'grid gap-5 @2xl:grid-cols-[11rem_1fr] @2xl:gap-10'">
    <div class="flex flex-wrap items-start justify-between gap-3" :class="!flat && '@2xl:flex-col @2xl:justify-start'">
      <div class="space-y-0.5">
        <h3 class="text-sm font-semibold text-foreground">{{ title }}</h3>
        <p v-if="description" class="text-sm text-muted-foreground">{{ description }}</p>
      </div>
      <slot name="action" />
    </div>
    <div class="min-w-0" :class="contentClass">
      <slot />
    </div>
  </section>
</template>
