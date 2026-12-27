<script setup lang="ts">
import { Input } from '@/components/ui/input'
import { useCapsInput } from '@/composables/common/useCapsInput'
import type { CapsKind } from '@/helpers/common/textCaseHelper'

/** `<Input>` typed in capital letters and saved as "Denmark" (textCaseHelper). Works with `v-bind="componentField"` and `v-model`. */
const props = defineProps<{ modelValue?: string | number | null; kind?: CapsKind }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const { onTyped, commit } = useCapsInput(props, emit)
</script>

<template>
  <!-- capture: runs before the form's own listeners on the same box -->
  <Input
    :model-value="modelValue ?? undefined"
    class="uppercase placeholder:normal-case"
    autocapitalize="characters"
    @update:model-value="emit('update:modelValue', String($event))"
    @input.capture="onTyped"
    @change.capture="commit"
    @blur.capture="commit"
    @keydown.enter.capture="commit"
  />
</template>
