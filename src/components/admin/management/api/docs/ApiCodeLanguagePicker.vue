<script setup lang="ts">
import { Button } from '@/components/ui/button'
import type { ApiCodeLanguage } from '@/types/admin/apiKeys'

defineProps<{
  modelValue: ApiCodeLanguage
  options: { value: ApiCodeLanguage; label: string }[]
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: ApiCodeLanguage): void }>()
</script>

<template>
  <div class="inline-flex rounded-lg border p-0.5" role="tablist" aria-label="Code language">
    <Button
      v-for="option in options"
      :key="option.value"
      role="tab"
      size="sm"
      class="h-7 px-2.5 text-xs"
      :variant="modelValue === option.value ? 'secondary' : 'ghost'"
      :aria-selected="modelValue === option.value"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </Button>
  </div>
</template>
