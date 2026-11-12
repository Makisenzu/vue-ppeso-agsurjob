<script setup lang="ts">
import { AlertCircle, ChevronRight, MapPin, RefreshCw, Send, UserPlus } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMunicipalDashboard } from '@/composables/peso/municipalPeso/useMunicipalDashboard'

const { municipality, isLoading, loadError, hasNoTown, stats, groups, topSkills, topSkillMax, load } = useMunicipalDashboard()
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
      <!-- ─── Totals ─── -->
      <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <template v-if="isLoading && stats.length === 0">
          <Skeleton v-for="i in 4" :key="i" class="h-28 w-full rounded-xl" />
        </template>
        <template v-else>
          <component
            :is="stat.to ? 'AppLink' : 'div'"
            v-for="stat in stats"
            :key="stat.label"
            v-bind="stat.to ? { to: stat.to } : {}"
            class="group rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Card class="h-full py-4 transition-colors" :class="stat.to && 'group-hover:bg-muted/40'">
              <CardContent class="grid gap-1 px-4">
                <dt class="flex items-center justify-between text-xs text-muted-foreground sm:text-sm">
                  {{ stat.label }}
                  <ChevronRight v-if="stat.to" class="size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                </dt>
                <dd class="text-2xl font-bold tabular-nums">{{ stat.value.toLocaleString() }}</dd>
                <dd class="text-xs text-muted-foreground">{{ stat.hint }}</dd>
              </CardContent>
            </Card>
          </component>
        </template>
      </dl>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <!-- ─── Top skills ─── -->
        <Card class="lg:col-span-2">
          <CardHeader>
            <CardTitle class="text-base">Most common skills</CardTitle>
          </CardHeader>
          <CardContent>
            <div v-if="isLoading && topSkills.length === 0" class="grid gap-3">
              <Skeleton v-for="i in 5" :key="i" class="h-6 w-full" />
            </div>
            <p v-else-if="topSkills.length === 0" class="text-sm text-muted-foreground">No skills recorded for jobseekers in {{ municipality }} yet.</p>
            <ul v-else class="grid gap-3">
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
            <Button variant="link" size="sm" class="mt-3 h-auto cursor-pointer p-0" as-child>
              <AppLink :to="{ name: 'municipal-peso-skills-repository' }">Open the skill repository</AppLink>
            </Button>
          </CardContent>
        </Card>

        <!-- ─── Jobseekers by group ─── -->
        <Card>
          <CardHeader>
            <CardTitle class="text-base">Jobseekers</CardTitle>
          </CardHeader>
          <CardContent>
            <div v-if="isLoading && groups.length === 0" class="grid gap-3">
              <Skeleton v-for="i in 4" :key="i" class="h-6 w-full" />
            </div>
            <dl v-else class="divide-y text-sm">
              <div v-for="group in groups" :key="group.label" class="flex items-center justify-between py-2 first:pt-0 last:pb-0">
                <dt class="text-muted-foreground">{{ group.label }}</dt>
                <dd class="font-medium tabular-nums">{{ group.value.toLocaleString() }}</dd>
              </div>
            </dl>
            <Button variant="outline" size="sm" class="mt-4 w-full cursor-pointer" as-child>
              <AppLink :to="{ name: 'municipal-peso-endorsements' }">
                <Send class="size-4 shrink-0" />
                Endorsements
              </AppLink>
            </Button>
          </CardContent>
        </Card>
      </div>
    </template>
  </div>
</template>
