<script setup lang="ts">
import { Check, Copy, KeyRound } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ApiCodeBlock from './ApiCodeBlock.vue'
import ApiCodeLanguagePicker from './ApiCodeLanguagePicker.vue'
import { useApiDocsOverview } from '@/composables/admin/useApiDocsOverview'
import { getApiMethodBadgeClass } from '@/helpers/admin/apiKeyHelper'

const {
  baseUrl,
  isBaseUrlCopied,
  copyBaseUrl,
  codeLanguages,
  codeLanguage,
  setCodeLanguage,
  quickStart,
  routes,
  listParameters,
  listResponseExample,
  errorExample,
  statusCodes,
  resourceGroups,
  totals,
  isLoading,
} = useApiDocsOverview()
</script>

<template>
  <article class="flex max-w-4xl flex-col gap-10 pb-10">
    <!-- Introduction -->
    <section id="introduction" class="flex scroll-mt-6 flex-col gap-3">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">AGSURJOBS API</h1>
      <p class="text-sm text-muted-foreground">
        Read and write portal data from other systems. JSON in, JSON out.
        <template v-if="!isLoading">{{ totals.tables }} resources, {{ totals.endpoints }} endpoints.</template>
      </p>
      <div class="flex items-center gap-2">
        <code class="min-w-0 flex-1 break-all rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs">{{ baseUrl }}</code>
        <Button variant="outline" size="sm" aria-label="Copy the base URL" @click="copyBaseUrl">
          <Check v-if="isBaseUrlCopied" class="size-4" />
          <Copy v-else class="size-4" />
        </Button>
      </div>
      <div class="flex justify-end">
        <ApiCodeLanguagePicker :model-value="codeLanguage" :options="codeLanguages" @update:model-value="setCodeLanguage" />
      </div>
      <ApiCodeBlock :code="quickStart[codeLanguage]" label="Quick start" />
    </section>

    <!-- Authentication -->
    <section id="authentication" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Authentication</h2>
      <p class="text-sm text-muted-foreground">Send your key in the <code class="font-mono text-xs">x-api-key</code> header. Call from a server only.</p>
      <ApiCodeBlock code="x-api-key: agsur_1a2b3c4d_••••••••" label="Header" />
      <ul class="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
        <li>Each key works only on the endpoints granted to it.</li>
        <li>The key is shown once. Lost it? Revoke it and create a new one.</li>
      </ul>
      <div>
        <Button variant="outline" size="sm" as-child>
          <AppLink :to="{ name: 'admin-api-keys' }">
            <KeyRound class="size-4" />
            API Keys
          </AppLink>
        </Button>
      </div>
    </section>

    <!-- Requests -->
    <section id="requests" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Requests</h2>
      <div class="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="text-center">Method</TableHead>
              <TableHead class="text-left">Path</TableHead>
              <TableHead class="text-left">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="route in routes" :key="`${route.method} ${route.path}`">
              <TableCell class="text-center">
                <Badge variant="outline" class="font-mono text-[10px]" :class="getApiMethodBadgeClass(route.method)">{{ route.method }}</Badge>
              </TableCell>
              <TableCell class="text-left font-mono text-xs">{{ route.path }}</TableCell>
              <TableCell class="text-left text-sm">{{ route.summary }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <p class="text-xs text-muted-foreground">PATCH and DELETE change one row at a time. Bodies up to 1 MB.</p>
    </section>

    <!-- Listing -->
    <section id="listing" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Filters and paging</h2>
      <div class="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="text-left">Parameter</TableHead>
              <TableHead class="text-center">Type</TableHead>
              <TableHead class="text-left">Use</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="parameter in listParameters" :key="parameter.name">
              <TableCell class="text-left font-mono text-xs">{{ parameter.name }}</TableCell>
              <TableCell class="text-center font-mono text-xs text-muted-foreground">{{ parameter.type }}</TableCell>
              <TableCell class="text-left text-sm">{{ parameter.description }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <ApiCodeBlock code="GET /esmdd/tupad?status=Approved&order=created_at.desc&limit=100" label="Example" />
      <ApiCodeBlock :code="listResponseExample" label="Response" />
    </section>

    <!-- Errors -->
    <section id="errors" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Errors</h2>
      <div class="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="text-center">Status</TableHead>
              <TableHead class="text-left">Meaning</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="code in statusCodes" :key="code.status">
              <TableCell class="text-center font-mono text-xs">{{ code.status }}</TableCell>
              <TableCell class="text-left text-sm">{{ code.meaning }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <ApiCodeBlock :code="errorExample" label="Error body" />
    </section>

    <!-- Privacy -->
    <section id="privacy" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Personal data</h2>
      <ul class="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
        <li>
          <Badge variant="outline" class="border-amber-500/40 text-[10px] text-amber-700 dark:text-amber-400">Personal data</Badge>
          endpoints need a data sharing agreement with the Provincial PESO.
        </li>
        <li>Every call is logged. Data values are never logged.</li>
      </ul>
    </section>

    <!-- Resources -->
    <section id="resources" class="flex scroll-mt-6 flex-col gap-4">
      <h2 class="text-xl font-semibold tracking-tight">Resources</h2>
      <div v-if="isLoading" class="flex flex-col gap-2">
        <Skeleton v-for="n in 4" :key="n" class="h-24 w-full" />
      </div>
      <div v-for="group in resourceGroups" v-else :key="group.schema" class="flex flex-col gap-2">
        <div class="flex flex-wrap items-baseline gap-2">
          <h3 class="font-mono text-sm font-semibold">{{ group.schema }}</h3>
          <span class="text-xs text-muted-foreground">{{ group.description }}</span>
        </div>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <AppLink
            v-for="item in group.tables"
            :key="item.table"
            :to="item.to"
            class="flex min-w-0 items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 transition-colors hover:bg-muted/50"
          >
            <span class="truncate font-mono text-xs">{{ item.table }}</span>
            <span class="flex shrink-0 items-center gap-1">
              <Badge v-if="item.hasPersonalData" variant="outline" class="border-amber-500/40 px-1 text-[10px] text-amber-700 dark:text-amber-400">Personal</Badge>
              <Badge v-if="item.readOnly" variant="secondary" class="px-1 text-[10px]">Read-only</Badge>
            </span>
          </AppLink>
        </div>
      </div>
    </section>
  </article>
</template>
