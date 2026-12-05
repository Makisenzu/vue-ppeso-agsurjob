<script setup lang="ts">
import NewsPosts from '@/components/peso/ProvincialPeso/Administrative/Publications/NewsPosts.vue'
import { usePublications } from '@/composables/peso/provincialPeso/usePublications'

const { title, description } = usePublications()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ title }}</h1>
      <p class="text-sm text-muted-foreground">{{ description }}</p>
    </div>

    <NewsPosts />
  </div>
</template>
