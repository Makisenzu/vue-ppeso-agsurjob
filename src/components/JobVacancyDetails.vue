<script setup lang="ts">
import { computed } from 'vue'
import { Separator } from '@/components/ui/separator'
import { toJobVacancyDetailSections, type JobVacancyDetailSource } from '@/helpers/common/jobVacancyHelper'
import type { JobVacancyMatching } from '@/types/common/jobVacancy'

/**
 * The full content of any job vacancy, read-only (DESIGN.md 5.1): job description, overview,
 * qualifications, skills and who it is open to. Props in, no overlay, no fetching, so every
 * page that shows a vacancy (job fair employers, recruitment activities, employers) renders it the same way.
 * `matching` (skills and related courses) is null while the page loads it.
 */
const props = defineProps<{
  vacancy: JobVacancyDetailSource
  matching: JobVacancyMatching | null
}>()

const sections = computed(() => toJobVacancyDetailSections(props.vacancy, props.matching))
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-2">
      <h2 class="text-base font-semibold">Job Description</h2>
      <p class="max-w-3xl text-sm whitespace-pre-line text-muted-foreground">
        {{ vacancy.job_description || 'No description.' }}
      </p>
    </section>

    <template v-for="section in sections" :key="section.title">
      <Separator />
      <section class="space-y-4">
        <h2 class="text-base font-semibold">{{ section.title }}</h2>
        <dl class="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <div
            v-for="item in section.items"
            :key="item.label"
            class="min-w-0 space-y-1"
            :class="{ 'sm:col-span-2': item.wide }"
          >
            <dt class="text-xs text-muted-foreground">{{ item.label }}</dt>
            <dd class="text-sm font-medium break-words">{{ item.value }}</dd>
          </div>
        </dl>
      </section>
    </template>
  </div>
</template>
