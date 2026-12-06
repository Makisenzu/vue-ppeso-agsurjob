<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { DateValue } from '@internationalized/date'
import { CalendarIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useDateInputField } from '@/composables/common/useDateInputField'

/**
 * Date field typed MM/DD/YYYY (the slashes are added as the digits are typed), or picked on the calendar,
 * bound to an ISO day (yyyy-MM-dd). Use it where typing is quicker than paging the calendar, like a birth date.
 * id / aria attributes land on the text box.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  modelValue?: string | null
  min?: string
  max?: string
  placeholder?: string
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const { text, onInput, isInvalid, calendarValue, minValue, maxValue, select } = useDateInputField(props, emit)
</script>

<template>
  <div :class="cn('relative w-full min-w-0', props.class)">
    <Input
      v-bind="$attrs"
      :model-value="text"
      inputmode="numeric"
      autocomplete="off"
      maxlength="10"
      :placeholder="placeholder ?? 'MM/DD/YYYY'"
      :disabled="disabled"
      :aria-invalid="isInvalid || $attrs['aria-invalid'] || undefined"
      class="pr-10 tabular-nums"
      @update:model-value="onInput(String($event))"
    />
    <Popover v-slot="{ close }">
      <PopoverTrigger as-child>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer text-muted-foreground"
          :disabled="disabled"
          aria-label="Pick on the calendar"
        >
          <CalendarIcon class="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-0" align="end">
        <Calendar
          :model-value="calendarValue"
          :min-value="minValue"
          :max-value="maxValue"
          layout="month-and-year"
          initial-focus
          @update:model-value="(value) => { select(value as DateValue | undefined); close() }"
        />
      </PopoverContent>
    </Popover>
  </div>
</template>
