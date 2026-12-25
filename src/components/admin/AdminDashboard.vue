<script setup lang="ts">
import { AlertCircle, RefreshCw, UserPlus } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdminDashboard } from '@/composables/admin/useAdminDashboard'

const { isLoading, loadError, isFirstLoad, statCards, charts, refresh } = useAdminDashboard()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
      <div class="flex flex-wrap gap-2 self-start sm:self-auto">
        <Button size="sm" class="cursor-pointer" as-child>
          <AppLink :to="{ name: 'account-new' }">
            <UserPlus class="size-4 shrink-0" />
            New Account
          </AppLink>
        </Button>
        <Button variant="outline" size="sm" class="cursor-pointer" :disabled="isLoading" @click="refresh">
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

    <template v-if="isFirstLoad">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton v-for="n in 4" :key="n" class="h-28 w-full rounded-xl" />
      </div>
      <div class="grid gap-4 lg:grid-cols-2">
        <Skeleton v-for="n in 2" :key="n" class="h-80 w-full rounded-xl" />
      </div>
    </template>

    <template v-else-if="statCards.length">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AppLink
          v-for="stat in statCards"
          :key="stat.label"
          :to="stat.to"
          class="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card class="h-full transition-colors hover:bg-muted/50">
            <CardHeader>
              <CardDescription>{{ stat.label }}</CardDescription>
              <CardTitle class="text-3xl font-semibold tabular-nums">{{ stat.value.toLocaleString() }}</CardTitle>
            </CardHeader>
          </Card>
        </AppLink>
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        <Card v-for="chart in charts" :key="chart.title">
          <CardContent class="flex flex-col gap-3">
            <p class="text-sm font-semibold">{{ chart.title }}</p>
            <p v-if="!chart.bars.length" class="text-sm text-muted-foreground">No accounts yet.</p>
            <ul v-else class="grid gap-3">
              <li v-for="bar in chart.bars" :key="bar.label" class="grid gap-1">
                <div class="flex items-center justify-between gap-2 text-sm">
                  <span class="truncate font-medium">{{ bar.label }}</span>
                  <span class="tabular-nums text-muted-foreground">{{ bar.value.toLocaleString() }}</span>
                </div>
                <div class="h-2 overflow-hidden rounded-full bg-muted" role="presentation">
                  <div class="h-full rounded-full bg-primary" :style="{ width: `${bar.percent}%` }" />
                </div>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </template>
  </div>
</template>
