<script setup lang="ts">
import { ArrowLeft, FileQuestion } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { useSiteContentSectionPage } from '@/composables/peso/provincialPeso/useSiteContentSectionPage'

/** Manage page of any Site Contents section; the route's :section picks the editor */
const { section, editor, goBack } = useSiteContentSectionPage()
</script>

<template>
  <div class="w-full min-w-0 space-y-6">
    <div class="flex items-start gap-3">
      <Button variant="ghost" size="icon" class="size-10 shrink-0 sm:size-9" aria-label="Back to Site Contents" @click="goBack">
        <ArrowLeft class="size-4" />
      </Button>
      <div class="min-w-0">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ section?.title ?? 'Section not found' }}</h1>
        <p v-if="section" class="text-sm text-muted-foreground">Shown on the {{ section.shownOn }}.</p>
      </div>
    </div>

    <component :is="editor.component" v-if="section && editor" :key="section.id" v-bind="editor.props ?? {}" />

    <Empty v-else class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon"><FileQuestion /></EmptyMedia>
        <EmptyTitle>This section doesn't exist</EmptyTitle>
        <EmptyDescription>Pick a section from Site Contents.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button @click="goBack">Back to Site Contents</Button>
      </EmptyContent>
    </Empty>
  </div>
</template>
