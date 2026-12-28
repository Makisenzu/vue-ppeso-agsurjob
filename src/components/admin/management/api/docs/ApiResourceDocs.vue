<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ApiCodeBlock from './ApiCodeBlock.vue'
import ApiCodeLanguagePicker from './ApiCodeLanguagePicker.vue'
import { useApiResourceDocs } from '@/composables/admin/useApiResourceDocs'

const { header, fields, endpoints, codeLanguages, codeLanguage, setCodeLanguage, isLoading, notFound, notShared } = useApiResourceDocs()
</script>

<template>
  <div v-if="isLoading && !header" class="flex max-w-4xl flex-col gap-3">
    <Skeleton class="h-9 w-72" />
    <Skeleton class="h-40 w-full" />
    <Skeleton class="h-64 w-full" />
  </div>

  <Empty v-else-if="notFound || !header" class="border">
    <EmptyHeader>
      <EmptyTitle>{{ notShared ? 'Not shared with this key' : 'Resource not found' }}</EmptyTitle>
      <EmptyDescription>{{ notShared ? 'Grant it on the key to add it to these docs.' : 'No table by this name.' }}</EmptyDescription>
    </EmptyHeader>
  </Empty>

  <article v-else class="flex max-w-4xl flex-col gap-10 pb-10">
    <header class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="break-all font-mono text-2xl font-bold tracking-tight">{{ header.name }}</h1>
        <Badge v-if="header.hasPersonalData" variant="outline" class="border-amber-500/40 text-amber-700 dark:text-amber-400">Personal data</Badge>
        <Badge v-if="header.readOnly" variant="secondary">Read-only</Badge>
      </div>
      <p v-if="header.description" class="text-sm text-muted-foreground">{{ header.description }}</p>
      <p class="text-xs text-muted-foreground">
        <template v-if="header.primaryKey">Primary key: <code class="font-mono">{{ header.primaryKey }}</code></template>
        <template v-else>No primary key: list and create only.</template>
      </p>
    </header>

    <!-- Fields -->
    <section class="flex flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Fields</h2>
      <div class="rounded-md border bg-card">
        <Table class="table-stack">
          <TableHeader>
            <TableRow>
              <TableHead class="text-left">Field</TableHead>
              <TableHead class="text-center">Type</TableHead>
              <TableHead class="text-center">On create</TableHead>
              <TableHead class="text-left">Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="field in fields" :key="field.name">
              <TableCell class="text-left">
                <div class="flex items-center gap-1.5">
                  <span class="font-mono text-xs font-medium">{{ field.name }}</span>
                  <span v-if="field.isPrimaryKey" class="text-xs text-muted-foreground">· Primary key</span>
                </div>
              </TableCell>
              <TableCell data-label="Type" class="text-center font-mono text-xs text-muted-foreground" :title="field.rawType">{{ field.type }}</TableCell>
              <TableCell data-label="On create" class="text-center text-xs" :class="field.usage === 'Required' ? 'font-medium' : 'text-muted-foreground'">
                {{ field.usage }}
              </TableCell>
              <TableCell data-label="Notes" class="text-left text-xs text-muted-foreground">{{ field.notes || '—' }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>

    <!-- Endpoints -->
    <section class="flex flex-col gap-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-xl font-semibold tracking-tight">Endpoints</h2>
        <ApiCodeLanguagePicker :model-value="codeLanguage" :options="codeLanguages" @update:model-value="setCodeLanguage" />
      </div>

      <Collapsible v-for="endpoint in endpoints" :id="endpoint.id" :key="endpoint.id" class="group scroll-mt-6 rounded-lg border bg-card">
        <CollapsibleTrigger
          class="flex w-full min-w-0 items-center gap-2 rounded-lg p-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Badge variant="outline" class="font-mono" :class="endpoint.methodClass">{{ endpoint.method }}</Badge>
          <code class="min-w-0 flex-1 break-all font-mono text-sm">{{ endpoint.path }}</code>
          <ChevronDown class="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent class="flex flex-col gap-3 px-4 pb-4">
          <p class="text-sm">
            <span class="font-semibold">{{ endpoint.summary }}.</span>
            <span class="text-muted-foreground"> {{ endpoint.description }}</span>
          </p>

          <div v-if="endpoint.parameters.length" class="rounded-md border">
            <Table class="table-stack">
              <TableHeader>
                <TableRow>
                  <TableHead class="text-left">Parameter</TableHead>
                  <TableHead class="text-center">Type</TableHead>
                  <TableHead class="text-left">Use</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="parameter in endpoint.parameters" :key="`${parameter.in}-${parameter.name}`">
                  <TableCell class="text-left font-mono text-xs">
                    {{ parameter.name }}<span v-if="parameter.required" class="text-destructive">*</span>
                  </TableCell>
                  <TableCell data-label="Type" class="text-center font-mono text-xs text-muted-foreground">{{ parameter.type }}</TableCell>
                  <TableCell data-label="Use" class="text-left text-xs">{{ parameter.description }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <ApiCodeBlock v-if="endpoint.requestBody" :code="endpoint.requestBody" label="Body" />
          <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <ApiCodeBlock :code="endpoint.examples[codeLanguage]" label="Request" />
            <ApiCodeBlock :code="endpoint.response" :label="`Response ${endpoint.responseStatus}`" />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  </article>
</template>
