<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { X } from '@lucide/vue'
import ReferenceAddPicker from '@/components/ReferenceAddPicker.vue'
import { Badge } from '@/components/ui/badge'
import type { ReferenceOption } from '@/types/common/referenceList'

/**
 * Several picks from a searchable list, bound to a string array and shown as chips. Works with `v-model` and with
 * `v-bind="componentField"` inside <FormControl> (id / aria attributes land on the button).
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  modelValue?: string[] | null
  options: ReferenceOption[]
  /** Most picks allowed; no limit when left out */
  max?: number
  placeholder: string
  searchPlaceholder?: string
  specifyPlaceholder?: string
  loading?: boolean
  disabled?: boolean
  /** Keep the "Others" text as typed */
  plain?: boolean
  size?: 'sm' | 'default'
  class?: HTMLAttributes['class']
}>()

// input / change / blur are declared (never emitted) so a form's handlers don't reach the inner text boxes
const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void
  (e: 'input' | 'change' | 'blur', value: never): void
}>()

const add = (name: string) => emit('update:modelValue', [...(props.modelValue ?? []), name])
const remove = (index: number) => emit('update:modelValue', (props.modelValue ?? []).filter((_, i) => i !== index))
</script>

<template>
  <div class="min-w-0 space-y-2" :class="props.class">
    <ReferenceAddPicker
      v-bind="$attrs"
      :options="options"
      :taken="modelValue ?? []"
      :placeholder="placeholder"
      :search-placeholder="searchPlaceholder"
      :specify-placeholder="specifyPlaceholder"
      :loading="loading"
      :size="size"
      :plain="plain"
      :disabled="disabled || (max !== undefined && (modelValue?.length ?? 0) >= max)"
      @add="add"
    />
    <div v-if="modelValue?.length" class="flex flex-wrap gap-1.5">
      <Badge v-for="(item, index) in modelValue" :key="item" variant="secondary" class="max-w-full gap-1 py-0.5" :class="size === 'sm' ? 'text-[11px]' : 'text-xs sm:text-sm'">
        <span class="truncate">{{ item }}</span>
        <button
          type="button"
          class="-mr-1 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-5"
          :disabled="disabled"
          :aria-label="`Remove ${item}`"
          @click="remove(index)"
        >
          <X class="size-3.5" />
        </button>
      </Badge>
    </div>
  </div>
</template>
