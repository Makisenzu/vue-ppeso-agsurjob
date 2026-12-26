<script setup lang="ts">
import { ArrowLeft, Download, Loader2, Printer } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useNsrpForm2Generate } from '@/composables/peso/useNsrpForm2Generate'

// Shared by Provincial and Municipal PESO: preview, print and download the chosen employers' NSRP Form 2
const {
  backLink,
  entries,
  isLoading,
  loadError,
  load,
  activeId,
  isVacancyIncluded,
  toggleVacancy,
  previewPages,
  isRendering,
  previewError,
  renderPreview,
  busy,
  print,
  download,
} = useNsrpForm2Generate()
</script>

<template>
  <div class="w-full min-w-0 space-y-4">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backLink.to">
        <ArrowLeft class="size-4" />
        {{ backLink.label }}
      </AppLink>
    </Button>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Generate NSRP Form 2</h1>
      <div v-if="entries.length" class="flex gap-2">
        <Button variant="outline" class="flex-1 sm:flex-none" :disabled="!!busy" @click="print">
          <Loader2 v-if="busy === 'print'" class="size-4 animate-spin" />
          <Printer v-else class="size-4" />
          Print
        </Button>
        <Button class="flex-1 sm:flex-none" :disabled="!!busy" @click="download">
          <Loader2 v-if="busy === 'download'" class="size-4 animate-spin" />
          <Download v-else class="size-4" />
          Download PDF
        </Button>
      </div>
    </div>

    <div
      v-if="loadError"
      class="space-y-3 rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      <p>{{ loadError }}</p>
      <Button variant="outline" size="sm" @click="load">Try again</Button>
    </div>

    <div v-else-if="isLoading" class="grid gap-4 lg:grid-cols-12">
      <Skeleton class="h-48 w-full rounded-xl lg:col-span-4" />
      <Skeleton class="h-[36rem] w-full rounded-xl lg:col-span-8" />
    </div>

    <p v-else-if="entries.length === 0" class="rounded-md border py-10 text-center text-sm text-muted-foreground">
      No employers selected.
    </p>

    <div v-else class="grid items-start gap-4 lg:grid-cols-12">
      <!-- Employers and the vacancies to print -->
      <ul class="min-w-0 divide-y rounded-xl border bg-card lg:sticky lg:top-20 lg:col-span-4 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
        <li v-for="{ establishment, vacancies } in entries" :key="establishment.id">
          <button
            type="button"
            class="w-full cursor-pointer px-4 py-3 text-left hover:bg-muted/50"
            :aria-expanded="activeId === establishment.id"
            @click="activeId = establishment.id"
          >
            <span class="block break-words text-sm font-medium" :class="{ 'text-primary': activeId === establishment.id }">
              {{ establishment.business_name }}
            </span>
            <span class="block text-xs text-muted-foreground">
              {{ vacancies.length }} open {{ vacancies.length === 1 ? 'vacancy' : 'vacancies' }}
            </span>
          </button>
          <div v-if="activeId === establishment.id" class="space-y-2 px-4 pb-4">
            <p v-if="vacancies.length === 0" class="text-xs text-muted-foreground">The vacancy page prints blank.</p>
            <label v-for="vacancy in vacancies" :key="vacancy.id" class="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox
                class="mt-0.5"
                :model-value="isVacancyIncluded(vacancy.id)"
                @update:model-value="(value) => toggleVacancy(vacancy.id, value === true)"
              />
              <span class="min-w-0 break-words">{{ vacancy.position_title }}</span>
            </label>
          </div>
        </li>
      </ul>

      <!-- Preview -->
      <div class="min-w-0 space-y-4 lg:col-span-8" :aria-busy="isRendering">
        <div v-if="previewError" class="space-y-3 rounded-md border p-6 text-center text-sm text-destructive">
          <p>{{ previewError }}</p>
          <Button variant="outline" size="sm" @click="renderPreview">Try again</Button>
        </div>
        <Skeleton v-else-if="previewPages.length === 0" class="aspect-[1/1.414] w-full" />
        <img
          v-for="(src, index) in previewPages"
          v-else
          :key="index"
          :src="src"
          :alt="`Page ${index + 1} of the form`"
          class="w-full rounded-md border bg-white transition-opacity"
          :class="{ 'opacity-60': isRendering }"
        />
      </div>
    </div>
  </div>
</template>
