<script setup lang="ts">
import { AlertCircle, RefreshCw, Send, UserPlus } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMunicipalDashboard } from '@/composables/peso/municipalPeso/useMunicipalDashboard'

const {
  isLoading,
  loadError,
  hasNoTown,
  stats,
  topStats,
  bottomStats,
  showEndorsements,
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
      <div v-if="isLoading && stats.length === 0" class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-80 w-full rounded-xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-80 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
      </div>
      <div v-else class="grid grid-cols-2 gap-4 lg:auto-rows-[minmax(10rem,auto)] lg:grid-cols-4">
        <Card
          v-for="stat in topStats"
          :key="stat.id"
          :class="['gap-0', stat.onClick && 'cursor-pointer transition-colors hover:bg-muted/50']"
          @click="stat.onClick?.()"
        >
          <CardHeader>
            <CardDescription>{{ stat.label }}</CardDescription>
            <CardTitle class="text-3xl font-semibold tabular-nums">{{ stat.value.toLocaleString() }}</CardTitle>
            <p class="text-xs text-muted-foreground">{{ stat.hint }}</p>
          </CardHeader>
        </Card>

        <!-- Most common skills -->
        <Card class="col-span-2 lg:row-span-2">
          <CardContent class="flex h-full min-h-0 flex-col gap-3">
            <p class="text-sm font-semibold">Most common skills</p>
            <p v-if="topSkills.length === 0" class="text-sm text-muted-foreground">
              No skills recorded yet.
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
          </CardContent>
        </Card>

        <!-- Jobseekers by group -->
        <Card class="col-span-2 lg:row-span-2">
          <CardContent class="flex h-full min-h-0 flex-col gap-3">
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
            <Button v-if="showEndorsements" variant="outline" size="sm" class="w-full cursor-pointer" as-child>
              <AppLink :to="{ name: 'municipal-peso-endorsements' }">
                <Send class="size-4 shrink-0" />
                Endorsements
              </AppLink>
            </Button>
          </CardContent>
        </Card>

        <Card
          v-for="stat in bottomStats"
          :key="stat.id"
          :class="['gap-0', stat.onClick && 'cursor-pointer transition-colors hover:bg-muted/50', bottomStats.length === 1 && 'col-span-2']"
          @click="stat.onClick?.()"
        >
          <CardHeader>
            <CardDescription>{{ stat.label }}</CardDescription>
            <CardTitle class="text-3xl font-semibold tabular-nums">{{ stat.value.toLocaleString() }}</CardTitle>
            <p class="text-xs text-muted-foreground">{{ stat.hint }}</p>
          </CardHeader>
        </Card>
      </div>
    </template>
  </div>
</template>

