<script setup lang="ts">
/** One group of NSRP fields. The wizard and the profile editor both put the groups inside one card. */
defineProps<{
  title: string
  description?: string
  flat?: boolean
  contentClass?: string
}>()
</script>

<template>
  <section class="space-y-5 sm:space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="space-y-0.5">
        <h3 class="font-semibold text-foreground" :class="flat ? 'text-sm' : 'text-sm sm:text-base'">{{ title }}</h3>
        <p v-if="description" class="text-sm text-muted-foreground">{{ description }}</p>
      </div>
      <slot name="action" />
    </div>
    <div :class="contentClass">
      <slot />
    </div>
  </section>
</template>
