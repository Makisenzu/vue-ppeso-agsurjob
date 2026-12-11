<script setup lang="ts">
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ApiCodeBlock from './ApiCodeBlock.vue'
import ApiCodeLanguagePicker from './ApiCodeLanguagePicker.vue'
import { useApiResourceDocs } from '@/composables/admin/useApiResourceDocs'

const { header, fields, endpoints, codeLanguages, codeLanguage, setCodeLanguage, isLoading, notFound } = useApiResourceDocs()
</script>

<template>
  <div v-if="isLoading && !header" class="flex max-w-4xl flex-col gap-3">
    <Skeleton class="h-9 w-72" />
    <Skeleton class="h-40 w-full" />
    <Skeleton class="h-64 w-full" />
  </div>

  <Empty v-else-if="notFound || !header" class="border">
    <EmptyHeader>
      <EmptyTitle>Resource not found</EmptyTitle>
      <EmptyDescription>The API has no table by this name.</EmptyDescription>
    </EmptyHeader>
  </Empty>

  <article v-else class="flex max-w-4xl flex-col gap-10 pb-10">
    <header class="flex flex-col gap-2">
      <span class="font-mono text-xs text-muted-foreground">{{ header.schema }}</span>
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="break-all font-mono text-2xl font-bold tracking-tight">{{ header.name }}</h1>
        <Badge v-if="header.hasPersonalData" variant="outline" class="border-amber-500/40 text-amber-700 dark:text-amber-400">Personal data</Badge>
        <Badge v-if="header.readOnly" variant="secondary">Read-only</Badge>
      </div>
      <p v-if="header.description" class="text-sm text-muted-foreground">{{ header.description }}</p>
      <p v-else class="text-sm text-muted-foreground">{{ header.schemaDescription }}</p>
      <p class="text-xs text-muted-foreground">
        Primary key:
        <code v-if="header.primaryKey" class="font-mono">{{ header.primaryKey }}</code>
        <span v-else>none (list and create only)</span>
      </p>
    </header>

    <!-- Fields -->
    <section class="flex flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Fields</h2>
      <div class="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Field</TableHead>
              <TableHead class="text-center">Type</TableHead>
              <TableHead class="text-center">On create</TableHead>
              <TableHead class="text-center">Null</TableHead>
              <TableHead>Description</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="field in fields" :key="field.name">
              <TableCell>
                <div class="flex items-center gap-1.5">
                  <span class="font-mono text-xs font-medium">{{ field.name }}</span>
                  <Badge v-if="field.isPrimaryKey" variant="outline" class="px-1 text-[10px]">PK</Badge>
                </div>
              </TableCell>
              <TableCell class="text-center font-mono text-xs text-muted-foreground" :title="field.rawType">{{ field.type }}</TableCell>
              <TableCell class="text-center text-xs">
                <span v-if="field.generated" class="text-muted-foreground">Set by the system</span>
                <span v-else-if="field.requiredOnInsert" class="font-medium">Required</span>
                <span v-else class="text-muted-foreground">Optional</span>
              </TableCell>
              <TableCell class="text-center text-xs text-muted-foreground">{{ field.nullable ? 'Yes' : 'No' }}</TableCell>
              <TableCell class="text-xs">
                <p v-if="field.description">{{ field.description }}</p>
                <p v-if="field.enumValues.length" class="text-muted-foreground">
                  One of: <span class="font-mono">{{ field.enumValues.join(', ') }}</span>
                </p>
                <span v-if="!field.description && !field.enumValues.length" class="text-muted-foreground">—</span>
              </TableCell>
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

      <div v-for="endpoint in endpoints" :id="endpoint.id" :key="endpoint.id" class="flex scroll-mt-6 flex-col gap-3 rounded-lg border bg-card p-4">
        <div class="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="outline" class="font-mono" :class="endpoint.methodClass">{{ endpoint.method }}</Badge>
          <code class="break-all font-mono text-sm">{{ endpoint.path }}</code>
        </div>
        <div>
          <h3 class="text-sm font-semibold">{{ endpoint.summary }}</h3>
          <p class="text-sm text-muted-foreground">{{ endpoint.description }}</p>
          <p class="mt-1 text-xs text-muted-foreground">Key permission: <span class="font-mono">{{ endpoint.permission }}</span></p>
        </div>

        <div class="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Parameter</TableHead>
                <TableHead class="text-center">In</TableHead>
                <TableHead class="text-center">Type</TableHead>
                <TableHead class="text-center">Required</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="parameter in endpoint.parameters" :key="`${parameter.in}-${parameter.name}`">
                <TableCell class="font-mono text-xs">{{ parameter.name }}</TableCell>
                <TableCell class="text-center text-xs text-muted-foreground">{{ parameter.in }}</TableCell>
                <TableCell class="text-center font-mono text-xs text-muted-foreground">{{ parameter.type }}</TableCell>
                <TableCell class="text-center text-xs">{{ parameter.required ? 'Yes' : 'No' }}</TableCell>
                <TableCell class="text-xs">{{ parameter.description }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <ApiCodeBlock v-if="endpoint.requestBody" :code="endpoint.requestBody" label="Request body" />
        <ApiCodeBlock :code="endpoint.examples[codeLanguage]" label="Example request" />
        <ApiCodeBlock :code="endpoint.response" :label="`${endpoint.responseStatus} response`" />
      </div>
    </section>
  </article>
</template>
