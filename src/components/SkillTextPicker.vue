<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import ReferenceMultiPicker from '@/components/ReferenceMultiPicker.vue'
import { useSkillTextPicker } from '@/composables/common/useSkillTextPicker'

/**
 * Drop-in for an `<Input>` on an NSRP skill text field: same comma-separated v-model, picked from the skill list
 * (migration 099) and shown as chips. Works with `v-bind="componentField"` and `v-model`.
 */
const props = defineProps<{
  modelValue?: string | null
  disabled?: boolean
  size?: 'sm' | 'default'
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const { names, skillOptions, isLoadingSkills } = useSkillTextPicker(props, emit)
</script>

<template>
  <ReferenceMultiPicker
    v-model="names"
    :options="skillOptions"
    :loading="isLoadingSkills"
    :disabled="disabled"
    :size="size"
    :class="props.class"
    plain
    placeholder="Select skill"
    search-placeholder="Search skill..."
    specify-placeholder="Specify skill"
  />
</template>
