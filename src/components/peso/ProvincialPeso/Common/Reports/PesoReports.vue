<script setup lang="ts">
import { FileBarChart } from '@lucide/vue'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { usePesoScope } from '@/composables/peso/usePesoScope'

// Shared by Provincial and Municipal PESO
const { isMunicipal, municipality } = usePesoScope()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <div class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
        Reports
      </h1>
      <p class="text-sm text-muted-foreground">
        {{ isMunicipal ? `${municipality || 'Municipal'} PESO reports.` : 'Provincial PESO reports.' }}
      </p>
    </div>

    <Empty class="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileBarChart />
        </EmptyMedia>
        <EmptyTitle>No reports yet</EmptyTitle>
        <EmptyDescription>Reports will appear here once they are set up.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </div>
</template>
