<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useYearPicker } from '@/composables/common/useYearPicker'

/**
 * Year field (e.g. year graduated) bound to plain text ("2024"). Works with `v-bind="componentField"` inside
 * <FormControl>: id / aria attributes and blur land on the button.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  modelValue?: string | number | null
  /** Oldest / latest year; by default the last 80 years up to this one */
  min?: number
  max?: number
  placeholder?: string
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const { label, years, rangeLabel, canGoOlder, canGoNewer, goOlder, goNewer, onOpenChange, select, clear } =
  useYearPicker(props, emit)
</script>

<template>
  <Popover v-slot="{ close }" @update:open="onOpenChange">
    <PopoverTrigger as-child>
      <Button
        v-bind="$attrs"
        type="button"
        variant="outline"
        :disabled="disabled"
        :class="cn('w-full justify-start gap-2 font-normal', !label && 'text-muted-foreground', props.class)"
      >
        <CalendarIcon class="size-4 shrink-0 opacity-60" />
        <span class="truncate">{{ label || placeholder || 'Select year' }}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-72 gap-2 p-3" align="start">
      <div class="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" class="size-9" aria-label="Older years" :disabled="!canGoOlder" @click="goOlder">
          <ChevronLeftIcon class="size-4 shrink-0" />
        </Button>
        <span class="text-sm font-medium" aria-live="polite">{{ rangeLabel }}</span>
        <Button type="button" variant="ghost" size="icon" class="size-9" aria-label="Newer years" :disabled="!canGoNewer" @click="goNewer">
          <ChevronRightIcon class="size-4 shrink-0" />
        </Button>
      </div>
      <div class="grid grid-cols-4 gap-1">
        <Button
          v-for="year in years"
          :key="year"
          type="button"
          :variant="String(year) === label ? 'default' : 'ghost'"
          class="h-10 px-0 font-normal sm:h-9"
          :aria-pressed="String(year) === label"
          @click="() => { select(year); close() }"
        >
          {{ year }}
        </Button>
      </div>
      <Button v-if="label" type="button" variant="ghost" size="sm" class="w-full" @click="() => { clear(); close() }">Clear</Button>
    </PopoverContent>
  </Popover>
</template>
