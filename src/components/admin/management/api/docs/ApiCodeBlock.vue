<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { useCopyText } from '@/composables/admin/useCopyText'

const props = defineProps<{
  code: string
  /** Shown top-left, e.g. "Request body" or "200 response" */
  label?: string
}>()

const { isCopied, copy } = useCopyText()
</script>

<template>
  <div class="overflow-hidden rounded-md border bg-muted/40">
    <div class="flex items-center justify-between gap-2 border-b bg-muted/60 px-3 py-1">
      <span class="text-xs font-medium text-muted-foreground">{{ label }}</span>
      <Button variant="ghost" size="sm" class="h-7 gap-1 px-2 text-xs" :aria-label="`Copy ${label ?? 'code'}`" @click="copy(props.code)">
        <Check v-if="isCopied" class="size-3.5" />
        <Copy v-else class="size-3.5" />
        {{ isCopied ? 'Copied' : 'Copy' }}
      </Button>
    </div>
    <pre class="max-h-96 overflow-auto p-3 font-mono text-xs leading-relaxed"><code>{{ code }}</code></pre>
  </div>
</template>
