<script setup lang="ts">
import { Check, Copy, KeyRound } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ApiCodeBlock from './ApiCodeBlock.vue'
import ApiCodeLanguagePicker from './ApiCodeLanguagePicker.vue'
import { useApiDocsOverview } from '@/composables/admin/useApiDocsOverview'

const {
  baseUrl,
  isBaseUrlCopied,
  copyBaseUrl,
  codeLanguages,
  codeLanguage,
  setCodeLanguage,
  quickStart,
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
        Other systems use this REST API to read and write AGSURJOBS data: applicants, employers, job postings,
        PESO programs, reference lists and site content. Each table is a resource, and you call it with standard HTTP
        methods. Requests and responses are JSON.
      </p>
      <p v-if="!isLoading" class="text-sm text-muted-foreground">
        The API has {{ totals.tables }} resources and {{ totals.endpoints }} endpoints.
      </p>
      <div class="flex flex-col gap-1">
        <span class="text-xs font-medium text-muted-foreground">Base URL</span>
        <div class="flex items-center gap-2">
          <code class="min-w-0 flex-1 break-all rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs">{{ baseUrl }}</code>
          <Button variant="outline" size="sm" aria-label="Copy the base URL" @click="copyBaseUrl">
            <Check v-if="isBaseUrlCopied" class="size-4" />
            <Copy v-else class="size-4" />
          </Button>
        </div>
      </div>
      <div class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-sm font-semibold">Quick start</span>
          <ApiCodeLanguagePicker :model-value="codeLanguage" :options="codeLanguages" @update:model-value="setCodeLanguage" />
        </div>
        <ApiCodeBlock :code="quickStart[codeLanguage]" label="List five municipalities" />
      </div>
    </section>

    <!-- Authentication -->
    <section id="authentication" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Authentication</h2>
      <p class="text-sm text-muted-foreground">
        Every request needs an API key in the <code class="rounded bg-muted px-1 font-mono text-xs">x-api-key</code> header.
        Admins create keys under <strong>API Keys</strong> and tick which endpoints each key may call. A key that calls
        an endpoint it wasn't given gets <code class="font-mono text-xs">403</code>.
      </p>
      <ul class="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
        <li>The full key is shown once, when it is created. Store it in your system's secrets, not in code.</li>
        <li>Call the API from a server. Browsers are refused, so a key never ends up in a web page.</li>
        <li>A lost or leaked key is revoked on its page and replaced with a new one.</li>
      </ul>
      <ApiCodeBlock code="x-api-key: agsur_1a2b3c4d_••••••••••••••••••••••••••••••••••••••••••••••••" label="Header" />
      <div>
        <Button variant="outline" size="sm" as-child>
          <AppLink :to="{ name: 'admin-api-keys' }">
            <KeyRound class="size-4" />
            Manage API keys
          </AppLink>
        </Button>
      </div>
    </section>

    <!-- Requests -->
    <section id="requests" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Making requests</h2>
      <p class="text-sm text-muted-foreground">
        A resource is addressed by its schema and table. Tables with a single-column primary key also have routes for
        one row. Send bodies as JSON with <code class="font-mono text-xs">Content-Type: application/json</code>, up to 1 MB.
      </p>
      <div class="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="text-center">Method</TableHead>
              <TableHead>Path</TableHead>
              <TableHead>Does</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell class="text-center"><Badge variant="outline" class="font-mono text-[10px]">GET</Badge></TableCell>
              <TableCell class="font-mono text-xs">/{schema}/{table}</TableCell>
              <TableCell class="text-sm">List rows</TableCell>
            </TableRow>
            <TableRow>
              <TableCell class="text-center"><Badge variant="outline" class="font-mono text-[10px]">GET</Badge></TableCell>
              <TableCell class="font-mono text-xs">/{schema}/{table}/{id}</TableCell>
              <TableCell class="text-sm">Get one row by its primary key</TableCell>
            </TableRow>
            <TableRow>
              <TableCell class="text-center"><Badge variant="outline" class="font-mono text-[10px]">POST</Badge></TableCell>
              <TableCell class="font-mono text-xs">/{schema}/{table}</TableCell>
              <TableCell class="text-sm">Insert a JSON object, or an array of objects</TableCell>
            </TableRow>
            <TableRow>
              <TableCell class="text-center"><Badge variant="outline" class="font-mono text-[10px]">PATCH</Badge></TableCell>
              <TableCell class="font-mono text-xs">/{schema}/{table}/{id}</TableCell>
              <TableCell class="text-sm">Update the columns you send on one row</TableCell>
            </TableRow>
            <TableRow>
              <TableCell class="text-center"><Badge variant="outline" class="font-mono text-[10px]">DELETE</Badge></TableCell>
              <TableCell class="font-mono text-xs">/{schema}/{table}/{id}</TableCell>
              <TableCell class="text-sm">Delete one row</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <p class="text-sm text-muted-foreground">
        PATCH and DELETE always need an id, so one request can never change or remove many rows. Unknown columns are
        refused with <code class="font-mono text-xs">400</code>. Read-only resources (the audit trail, privacy consents
        and data subject requests) accept GET only.
      </p>
    </section>

    <!-- Listing -->
    <section id="listing" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Listing, filtering and paging</h2>
      <p class="text-sm text-muted-foreground">
        List endpoints return one page at a time and the total number of matching rows. Use
        <code class="font-mono text-xs">offset</code> to walk through the pages.
      </p>
      <div class="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parameter</TableHead>
              <TableHead class="text-center">Type</TableHead>
              <TableHead>Description</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="parameter in listParameters" :key="parameter.name">
              <TableCell class="font-mono text-xs">{{ parameter.name }}</TableCell>
              <TableCell class="text-center font-mono text-xs text-muted-foreground">{{ parameter.type }}</TableCell>
              <TableCell class="text-sm">{{ parameter.description }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <ApiCodeBlock code="GET /esmdd/tupad?status=Approved&order=created_at.desc&limit=100&offset=200&select=id,status" label="Example" />
      <ApiCodeBlock :code="listResponseExample" label="200 response" />
    </section>

    <!-- Errors -->
    <section id="errors" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Responses and errors</h2>
      <p class="text-sm text-muted-foreground">
        Success returns the data under <code class="font-mono text-xs">data</code>. Failure returns an HTTP status and
        a message under <code class="font-mono text-xs">error</code>.
      </p>
      <ApiCodeBlock :code="errorExample" label="403 response" />
      <div class="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="text-center">Status</TableHead>
              <TableHead>Meaning</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="code in statusCodes" :key="code.status">
              <TableCell class="text-center font-mono text-xs">{{ code.status }}</TableCell>
              <TableCell class="text-sm">{{ code.meaning }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>

    <!-- Privacy -->
    <section id="privacy" class="flex scroll-mt-6 flex-col gap-3">
      <h2 class="text-xl font-semibold tracking-tight">Personal data and logging</h2>
      <p class="text-sm text-muted-foreground">
        Resources marked <Badge variant="outline" class="border-amber-500/40 text-[10px] text-amber-700 dark:text-amber-400">Personal data</Badge>
        hold information protected by the Data Privacy Act of 2012. A system gets those endpoints only after a data
        sharing or processing agreement with the Provincial PESO.
      </p>
      <ul class="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
        <li>Every call is logged: which key, method, resource and record, and the status. The data itself is never logged.</li>
        <li>Calls on personal data also go to the portal's audit trail.</li>
        <li>Keep only what your system needs, and delete it when the purpose ends.</li>
      </ul>
    </section>

    <!-- Resources -->
    <section id="resources" class="flex scroll-mt-6 flex-col gap-4">
      <h2 class="text-xl font-semibold tracking-tight">Resources</h2>
      <div v-if="isLoading" class="flex flex-col gap-2">
        <Skeleton v-for="n in 4" :key="n" class="h-24 w-full" />
      </div>
      <div v-for="group in resourceGroups" v-else :key="group.schema" class="flex flex-col gap-2">
        <div>
          <h3 class="font-mono text-sm font-semibold">{{ group.schema }}</h3>
          <p class="text-xs text-muted-foreground">{{ group.description }}</p>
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
              <Badge v-if="item.hasPersonalData" variant="outline" class="border-amber-500/40 px-1 text-[10px] text-amber-700 dark:text-amber-400">PII</Badge>
              <Badge v-if="item.readOnly" variant="secondary" class="px-1 text-[10px]">Read-only</Badge>
              <span class="text-[11px] tabular-nums text-muted-foreground">{{ item.endpointCount }} endpoints</span>
            </span>
          </AppLink>
        </div>
      </div>
    </section>
  </article>
</template>
