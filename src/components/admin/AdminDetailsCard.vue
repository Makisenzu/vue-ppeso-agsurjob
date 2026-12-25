<script setup lang="ts">
import { Card, CardContent } from '@/components/ui/card'
import type { DetailsSection } from '@/types/admin/details'

/** Labelled values of an admin details page, one section under the other in a single card */
defineProps<{ sections: DetailsSection[] }>()
</script>

<template>
  <Card class="py-0">
    <CardContent class="divide-y px-6">
      <section v-for="section in sections" :key="section.title" class="space-y-4 py-6">
        <h2 class="font-semibold">{{ section.title }}</h2>
        <dl class="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          <div v-for="row in section.rows" :key="row.label" :class="['min-w-0 space-y-1', row.wide && 'sm:col-span-2']">
            <dt class="text-xs text-muted-foreground">{{ row.label }}</dt>
            <dd :class="['text-sm font-medium break-words', row.mono && 'font-mono text-xs break-all']">
              <AppLink v-if="row.href" :href="row.href" target="_blank" class="text-primary hover:underline">{{ row.value }}</AppLink>
              <template v-else>{{ row.value || '—' }}</template>
            </dd>
          </div>
        </dl>
      </section>
    </CardContent>
  </Card>
</template>
