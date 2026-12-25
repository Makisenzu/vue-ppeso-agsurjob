<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { usePageNumbers } from '@/composables/common/usePageNumbers'

/** Footer of a paged table: the range shown and numbered pages, as on the Applicant Registry */
const props = defineProps<{
  page: number
  pageSize: number
  total: number
  /** Plural name of the rows, e.g. "accounts" */
  noun: string
}>()

const emit = defineEmits<{ 'update:page': [page: number] }>()

const { pageCount, visiblePages, firstShown, lastShown } = usePageNumbers(props)
</script>

<template>
  <div class="flex flex-col items-center justify-between gap-3 border-t p-4 text-xs text-muted-foreground sm:flex-row">
    <div>
      Showing <span class="font-medium text-foreground">{{ firstShown }}</span>
      to <span class="font-medium text-foreground">{{ lastShown }}</span>
      of <span class="font-medium text-foreground">{{ total.toLocaleString() }}</span> {{ noun }}
    </div>

    <div class="flex items-center gap-2">
      <Button variant="outline" size="sm" class="h-8 cursor-pointer px-2.5 text-xs" :disabled="page <= 1" @click="emit('update:page', page - 1)">
        Previous
      </Button>
      <div class="flex items-center gap-1">
        <Button
          v-for="p in visiblePages"
          :key="p"
          size="sm"
          :variant="page === p ? 'default' : 'outline'"
          class="h-8 w-8 cursor-pointer p-0 text-xs"
          @click="emit('update:page', p)"
        >
          {{ p }}
        </Button>
        <span v-if="visiblePages[visiblePages.length - 1]! < pageCount" class="px-1 text-xs">... {{ pageCount.toLocaleString() }}</span>
      </div>
      <Button variant="outline" size="sm" class="h-8 cursor-pointer px-2.5 text-xs" :disabled="page >= pageCount" @click="emit('update:page', page + 1)">
        Next
      </Button>
    </div>
  </div>
</template>
