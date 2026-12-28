<script setup lang="ts">
// Checkbox rows for a question with several answers in the New Entry steps
import { Checkbox } from '@/components/ui/checkbox'

defineProps<{
  options: readonly string[]
  selected: readonly string[]
  /** Answers that can't be changed */
  locked?: readonly string[]
}>()

defineEmits<{ (e: 'toggle', option: string): void }>()
</script>

<template>
  <div class="-mx-2 grid gap-1 @md:grid-cols-2 @3xl:grid-cols-3">
    <label
      v-for="option in options"
      :key="option"
      class="flex min-h-11 items-center gap-3 rounded-md px-2 text-sm transition-colors sm:min-h-9"
      :class="locked?.includes(option) ? 'text-muted-foreground' : 'cursor-pointer hover:bg-muted/60'"
    >
      <Checkbox
        :model-value="selected.includes(option)"
        :disabled="locked?.includes(option)"
        @update:model-value="$emit('toggle', option)"
      />
      {{ option }}
    </label>
  </div>
</template>
