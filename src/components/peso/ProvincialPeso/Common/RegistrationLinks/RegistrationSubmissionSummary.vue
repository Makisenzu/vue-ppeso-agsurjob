<script setup lang="ts">
// What a jobseeker filled in on a registration link, section by section (describeRegistrationPayload)
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { SummarySection } from '@/helpers/peso/registrationLinkHelper'

defineProps<{ sections: SummarySection[] }>()
</script>

<template>
  <div class="flex flex-col gap-4">
    <Card v-for="section in sections" :key="section.title" class="gap-3">
      <CardHeader>
        <CardTitle class="text-base">{{ section.title }}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl class="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <div v-for="(row, idx) in section.rows" :key="`${row.label}-${idx}`" class="min-w-0">
            <dt class="text-xs text-muted-foreground">{{ row.label }}</dt>
            <dd class="text-sm font-medium break-words">{{ row.value }}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  </div>
</template>
