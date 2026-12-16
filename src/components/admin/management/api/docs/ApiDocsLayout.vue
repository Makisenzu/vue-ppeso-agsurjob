<script setup lang="ts">
import { BookOpen, Download, Loader2, Search } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useApiDocsNav } from '@/composables/admin/useApiDocsNav'

const { search, groups, guideSections, isLoading, keyOptions, scopeKeyId, setScope, isDownloading, downloadScopedDocs } = useApiDocsNav()
</script>

<template>
  <div class="flex w-full min-w-0 flex-col gap-6 lg:flex-row">
    <aside class="w-full shrink-0 lg:sticky lg:top-4 lg:max-h-[calc(100vh-6rem)] lg:w-64 lg:overflow-y-auto">
      <nav class="flex flex-col gap-4 rounded-lg border bg-card p-3" aria-label="API documentation">
        <div class="flex flex-col gap-1.5">
          <Label for="api-docs-scope" class="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Docs for</Label>
          <NativeSelect id="api-docs-scope" :model-value="scopeKeyId" class="w-full" size="sm" @update:model-value="setScope">
            <NativeSelectOption value="">All endpoints</NativeSelectOption>
            <NativeSelectOption v-for="option in keyOptions" :key="option.value" :value="option.value">{{ option.label }}</NativeSelectOption>
          </NativeSelect>
          <Button v-if="scopeKeyId" variant="outline" size="sm" :disabled="isDownloading" @click="downloadScopedDocs">
            <Loader2 v-if="isDownloading" class="size-4 animate-spin" />
            <Download v-else class="size-4" />
            Download docs
          </Button>
        </div>

        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-2 px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <BookOpen class="size-3.5" />
            Guide
          </div>
          <AppLink
            v-for="section in guideSections"
            :key="section.id"
            :to="section.to"
            class="rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            {{ section.title }}
          </AppLink>
        </div>

        <div class="flex flex-col gap-2">
          <span class="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reference</span>
          <div class="relative">
            <Search class="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input v-model="search" placeholder="Find a table" class="h-9 pl-8" aria-label="Find a table" />
          </div>

          <div v-if="isLoading" class="flex flex-col gap-1.5">
            <Skeleton v-for="n in 8" :key="n" class="h-6 w-full" />
          </div>
          <p v-else-if="!groups.length" class="px-2 text-xs text-muted-foreground">No table matches.</p>

          <div v-for="group in groups" :key="group.schema" class="flex flex-col">
            <span class="px-2 pt-2 pb-1 font-mono text-xs font-semibold">{{ group.schema }}</span>
            <AppLink
              v-for="item in group.tables"
              :key="item.table"
              :to="item.to"
              class="truncate rounded-md px-2 py-1 font-mono text-xs transition-colors hover:bg-muted"
              :class="item.isActive ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground'"
            >
              {{ item.table }}
            </AppLink>
          </div>
        </div>
      </nav>
    </aside>

    <div class="min-w-0 flex-1">
      <RouterView />
    </div>
  </div>
</template>
