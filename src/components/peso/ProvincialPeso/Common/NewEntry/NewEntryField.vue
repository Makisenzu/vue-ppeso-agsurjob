<script setup lang="ts">
// One labelled field of the New Entry steps, with its error below. The slot gets the id and invalid state for the control
import { useId } from 'vue'
import { Label } from '@/components/ui/label'

defineProps<{
  label: string
  required?: boolean
  error?: string
}>()

const id = useId()
</script>

<template>
  <div class="min-w-0 space-y-2">
    <Label :for="id" class="gap-1">
      {{ label }}<span v-if="required" class="text-destructive" aria-hidden="true">*</span>
    </Label>
    <slot :id="id" :invalid="!!error || undefined" />
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
  </div>
</template>
