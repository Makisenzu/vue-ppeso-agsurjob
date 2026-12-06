<script setup lang="ts">
import { ArrowLeft, Loader2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { useWellnessServiceCreate } from '@/composables/peso/provincialPeso/useWellnessServiceCreate'
import WellnessServiceFormFields from './WellnessServiceFormFields.vue'

// Add Wellness Service page (DESIGN.md 5.1: a form page, laid out like the New Post page). Rendering only.
const { backTo, isSaving, goBack, save } = useWellnessServiceCreate()
</script>

<template>
  <div class="mx-auto w-full max-w-3xl min-w-0 space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        Back to Wellness Services
      </AppLink>
    </Button>

    <header>
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Add Wellness Service</h1>
    </header>

    <form class="space-y-6" novalidate @submit.prevent="save">
      <WellnessServiceFormFields />

      <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" :disabled="isSaving" @click="goBack">Cancel</Button>
        <Button type="submit" :disabled="isSaving">
          <Loader2 v-if="isSaving" class="size-4 animate-spin" />
          {{ isSaving ? 'Saving...' : 'Add Wellness Service' }}
        </Button>
      </div>
    </form>
  </div>
</template>
