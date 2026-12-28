<script setup lang="ts">
// A repeated entry of the New Entry steps (a school, job, training or eligibility)
import { Trash2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'

withDefaults(defineProps<{ title: string; removable?: boolean }>(), { removable: true })

defineEmits<{ (e: 'remove'): void }>()
</script>

<template>
  <div class="space-y-4 rounded-lg border p-4">
    <div class="flex min-h-9 items-center justify-between">
      <h4 class="text-sm font-semibold text-foreground">{{ title }}</h4>
      <Button
        v-if="removable"
        type="button"
        variant="ghost"
        size="icon"
        class="-mr-2 size-9 text-muted-foreground hover:text-destructive"
        :aria-label="`Remove ${title}`"
        @click="$emit('remove')"
      >
        <Trash2 class="size-4 shrink-0" />
      </Button>
    </div>
    <div class="grid gap-x-3 gap-y-4 @md:grid-cols-2 @2xl:gap-x-4">
      <slot />
    </div>
  </div>
</template>
