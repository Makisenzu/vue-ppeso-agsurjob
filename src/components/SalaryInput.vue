<script setup lang="ts">
import { computed } from 'vue'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group'
import { formatSalaryDigits, toSalaryDigits } from '@/helpers/common/salaryGradeHelper'

/**
 * Monthly salary in whole pesos: the model is digits only ("15000"), shown as "₱ 15,000 / month".
 * Letters and symbols are dropped as they are typed. FormControl's id / aria attributes land on the input.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  modelValue?: string | null
  disabled?: boolean
  readonly?: boolean
  placeholder?: string
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const display = computed(() => formatSalaryDigits(props.modelValue))

// Rewrites the box on every keystroke, so a typed letter never shows even when the digits stay the same
function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  const digits = toSalaryDigits(input.value)
  input.value = formatSalaryDigits(digits)
  emit('update:modelValue', digits)
}
</script>

<template>
  <InputGroup :data-disabled="disabled || undefined">
    <InputGroupAddon>
      <InputGroupText>₱</InputGroupText>
    </InputGroupAddon>
    <InputGroupInput
      v-bind="$attrs"
      :model-value="display"
      type="text"
      inputmode="numeric"
      autocomplete="off"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      @input="onInput"
    />
    <InputGroupAddon align="inline-end">
      <InputGroupText>/ month</InputGroupText>
    </InputGroupAddon>
  </InputGroup>
</template>
