<script setup lang="ts">
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { DetailsRow } from '@/types/admin/details'

/** A card of labelled values on the admin details pages */
defineProps<{ title: string; rows: DetailsRow[] }>()
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ title }}</CardTitle>
    </CardHeader>
    <CardContent>
      <dl class="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        <div v-for="row in rows" :key="row.label" :class="['min-w-0 space-y-1', row.wide && 'sm:col-span-2']">
          <dt class="text-xs text-muted-foreground">{{ row.label }}</dt>
          <dd :class="['text-sm font-medium break-words', row.mono && 'font-mono text-xs break-all']">
            <Badge v-if="row.badgeClass && row.value" variant="outline" :class="['capitalize', row.badgeClass]">{{ row.value }}</Badge>
            <AppLink v-else-if="row.href" :href="row.href" target="_blank" class="text-primary hover:underline">{{ row.value }}</AppLink>
            <template v-else>{{ row.value || '—' }}</template>
          </dd>
        </div>
      </dl>
    </CardContent>
  </Card>
</template>
