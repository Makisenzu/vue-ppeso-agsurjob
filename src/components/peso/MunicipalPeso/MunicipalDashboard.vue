<script setup lang="ts">
import { AlertCircle, MapPin, RefreshCw, Send, UserPlus } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import MagicBento from '@/components/MagicBento.vue'
import { useMunicipalDashboard } from '@/composables/peso/municipalPeso/useMunicipalDashboard'

const {
  municipality,
  isLoading,
  loadError,
  hasNoTown,
  stats,
  bentoItems,
  bentoTheme,
  groupBars,
  topSkills,
  topSkillMax,
  load,
} = useMunicipalDashboard()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <!-- ─── Header ─── -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <p v-if="municipality" class="flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin class="size-4 shrink-0" />
          {{ municipality }} PESO
        </p>
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
      </div>
      <div class="flex flex-wrap gap-2 self-start sm:self-auto">
        <Button size="sm" class="cursor-pointer" as-child>
          <AppLink :to="{ name: 'municipal-peso-entry-new' }">
            <UserPlus class="size-4 shrink-0" />
            New Jobseeker
          </AppLink>
        </Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="isLoading" @click="load">
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          Refresh
        </Button>
      </div>
    </div>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't load the dashboard</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <Alert v-else-if="hasNoTown">
      <AlertCircle />
      <AlertTitle>Your account has no municipality</AlertTitle>
      <AlertDescription>
        Municipal PESO works on one town's records. Ask the admin to set your City / Municipality in Authorized Accounts.
      </AlertDescription>
    </Alert>

    <template v-else>
      <!-- ─── Bento: totals, top skills (2×2), jobseeker groups (2×2), totals ─── -->
      <div v-if="isLoading && stats.length === 0" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Skeleton class="h-36 w-full rounded-2xl" />
        <Skeleton class="h-36 w-full rounded-2xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-72 w-full rounded-2xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-72 w-full rounded-2xl" />
        <Skeleton class="h-36 w-full rounded-2xl" />
        <Skeleton class="h-36 w-full rounded-2xl" />
      </div>
      <MagicBento
        v-else
        :items="bentoItems"
        :theme="bentoTheme"
        :shadow="bentoTheme === 'dark'"
        :columns="4"
        :row-height="160"
        :text-auto-hide="false"
        class-name="municipal-totals"
      >
        <!-- Most common skills -->
        <template #item-skills>
          <div class="flex h-full min-h-0 flex-col gap-3">
            <p class="text-sm font-semibold">Most common skills</p>
            <p v-if="topSkills.length === 0" class="text-sm text-muted-foreground">
              No skills recorded for jobseekers in {{ municipality }} yet.
            </p>
            <ul v-else class="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto">
              <li v-for="skill in topSkills" :key="skill.name" class="grid gap-1">
                <div class="flex items-center justify-between gap-2 text-sm">
                  <span class="truncate font-medium">{{ skill.name }}</span>
                  <span class="tabular-nums text-muted-foreground">{{ skill.count.toLocaleString() }}</span>
                </div>
                <div class="h-2 overflow-hidden rounded-full bg-muted" role="presentation">
                  <div class="h-full rounded-full bg-primary" :style="{ width: `${(skill.count / topSkillMax) * 100}%` }" />
                </div>
              </li>
            </ul>
            <Button variant="link" size="sm" class="h-auto cursor-pointer self-start p-0" as-child>
              <AppLink :to="{ name: 'municipal-peso-skills-repository' }">Open the skill repository</AppLink>
            </Button>
          </div>
        </template>

        <!-- Jobseekers by group -->
        <template #item-groups>
          <div class="flex h-full min-h-0 flex-col gap-3">
            <p class="text-sm font-semibold">Jobseekers</p>
            <!-- Bar chart: one series, so one hue and no legend; values sit on the bars -->
            <div class="flex min-h-0 flex-1 flex-col">
              <div class="relative flex min-h-0 flex-1 items-end gap-3 border-b border-border/60" role="img" :aria-label="groupBars.map((g) => `${g.label}: ${g.value}`).join(', ')">
                <div
                  v-for="group in groupBars"
                  :key="group.label"
                  class="group/bar flex h-full flex-1 flex-col items-center justify-end gap-1"
                  :title="`${group.label}: ${group.value.toLocaleString()}`"
                >
                  <span class="text-xs font-medium tabular-nums">{{ group.value.toLocaleString() }}</span>
                  <div
                    class="w-full max-w-12 rounded-t-[4px] bg-primary transition-opacity group-hover/bar:opacity-80"
                    :style="{ height: `${Math.max(group.percent, group.value > 0 ? 2 : 0)}%` }"
                  />
                </div>
              </div>
              <div class="mt-1.5 flex gap-3">
                <span v-for="group in groupBars" :key="group.label" class="flex-1 truncate text-center text-xs text-muted-foreground">
                  {{ group.label }}
                </span>
              </div>
              <table class="sr-only">
                <caption>Jobseekers by group</caption>
                <tbody>
                  <tr v-for="group in groupBars" :key="group.label">
                    <th scope="row">{{ group.label }}</th>
                    <td>{{ group.value }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <Button variant="outline" size="sm" class="w-full cursor-pointer" as-child>
              <AppLink :to="{ name: 'municipal-peso-endorsements' }">
                <Send class="size-4 shrink-0" />
                Endorsements
              </AppLink>
            </Button>
          </div>
        </template>
      </MagicBento>
    </template>
  </div>
</template>

<style scoped>
/* The bento's titles are the totals here: show them as headline numbers */
:deep(.municipal-totals .magic-bento__title) {
  font-size: 1.75rem;
  line-height: 2.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
