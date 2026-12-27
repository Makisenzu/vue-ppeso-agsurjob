<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ChevronsUpDownIcon, X } from '@lucide/vue'
import CapsInput from '@/components/CapsInput.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Combobox,
  ComboboxAnchor,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxViewport,
} from '@/components/ui/combobox'
import { cn } from '@/lib/utils'
import { useReferenceAddPicker } from '@/composables/common/useReferenceAddPicker'
import type { ReferenceOption } from '@/types/common/referenceList'

/** Searchable list whose picks are added to a list kept by the parent (`add`). "Others" opens a text box. */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  options: ReferenceOption[]
  /** Names already added, left out of the list */
  taken: readonly string[]
  placeholder: string
  searchPlaceholder?: string
  specifyPlaceholder?: string
  disabled?: boolean
  loading?: boolean
  /** Keep the "Others" text as typed (skills like SMAW) instead of capital letters */
  plain?: boolean
  size?: 'sm' | 'default'
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{ (e: 'add', name: string): void }>()

const { searchTerm, visibleOptions, hiddenCount, isSpecifying, otherText, otherError, onSelect, addOther, closeOther } =
  useReferenceAddPicker(props, emit)
</script>

<template>
  <div :class="cn('min-w-0 space-y-1.5', props.class)">
    <Combobox
      :model-value="null"
      v-model:search-term="searchTerm"
      :ignore-filter="true"
      by="name"
      :disabled="disabled"
      @update:model-value="(value) => onSelect(value as ReferenceOption | null)"
    >
      <ComboboxAnchor as-child>
        <ComboboxTrigger as-child>
          <Button
            v-bind="$attrs"
            type="button"
            variant="outline"
            class="w-full justify-between overflow-hidden font-normal"
            :class="size === 'sm' && 'h-8 text-xs'"
            :disabled="disabled"
          >
            <span class="min-w-0 flex-1 truncate text-left text-muted-foreground">{{ loading ? 'Loading...' : placeholder }}</span>
            <ChevronsUpDownIcon class="size-4 shrink-0 opacity-50" />
          </Button>
        </ComboboxTrigger>
      </ComboboxAnchor>

      <ComboboxList class="min-w-72">
        <ComboboxInput
          :display-value="() => ''"
          :placeholder="searchPlaceholder || 'Search...'"
          @input="searchTerm = ($event.target as HTMLInputElement).value"
        />
        <ComboboxViewport>
          <ComboboxEmpty>No match found.</ComboboxEmpty>
          <ComboboxGroup>
            <ComboboxItem v-for="option in visibleOptions" :key="option.name" :value="option">
              <span class="min-w-0 flex-1">
                <span class="block truncate">{{ option.name }}</span>
                <span v-if="option.abbreviation || option.group" class="block truncate text-[11px] text-muted-foreground">
                  {{ [option.abbreviation, option.group].filter(Boolean).join(' · ') }}
                </span>
              </span>
            </ComboboxItem>
          </ComboboxGroup>
          <p v-if="hiddenCount > 0" class="px-2 py-1.5 text-center text-xs text-muted-foreground">
            {{ hiddenCount }} more, type to narrow the list
          </p>
        </ComboboxViewport>
      </ComboboxList>
    </Combobox>

    <template v-if="isSpecifying && !disabled">
      <div class="flex items-center gap-1.5">
        <component
          :is="plain ? Input : CapsInput"
          v-model="otherText"
          :placeholder="specifyPlaceholder || 'Please specify'"
          :aria-label="specifyPlaceholder || 'Please specify'"
          maxlength="60"
          :class="size === 'sm' && 'h-8 text-xs'"
          @keydown.enter.prevent="addOther"
        />
        <Button type="button" variant="outline" :class="size === 'sm' && 'h-8 text-xs'" @click="addOther">Add</Button>
        <Button type="button" variant="ghost" size="icon" class="shrink-0" :class="size === 'sm' && 'size-8'" aria-label="Cancel" @click="closeOther">
          <X class="size-4 shrink-0" />
        </Button>
      </div>
      <p v-if="otherError" class="text-xs text-destructive">{{ otherError }}</p>
    </template>
  </div>
</template>
