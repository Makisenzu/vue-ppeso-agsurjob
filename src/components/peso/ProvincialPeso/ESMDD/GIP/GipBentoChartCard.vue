<script setup lang="ts">
import { VisAxis, VisGroupedBar, VisXYContainer } from '@unovis/vue'
import {
  ChartContainer,
  ChartCrosshair,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
  type ChartConfig,
} from '@/components/ui/chart'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { ChevronRight } from '@lucide/vue'
import type { GenderDataPoint } from '@/types/peso/provincialPeso/gip'
import { formatTickYear, formatTooltipLabel } from '@/helpers/peso/provincialPeso/gipHelper'

/** One 2×2 chart tile of the GIP dashboard bento: yearly male / female bars */
defineProps<{
  title: string
  subtitle: string
  data: GenderDataPoint[]
  config: ChartConfig
  totals: { male: number; female: number; total: number }
  emptyLabel: string
  logo?: string
  fallback?: string
  showTotal?: boolean
}>()

defineEmits<{ view: [] }>()
</script>

<template>
  <Card class="col-span-2 lg:row-span-2">
    <CardContent class="flex h-full min-h-0 flex-col gap-3">
      <div class="flex items-start justify-between gap-2">
        <div class="flex min-w-0 items-center gap-3">
          <Avatar v-if="logo" class="size-9 rounded-lg border bg-background">
            <AvatarImage :src="logo" :alt="`${fallback} logo`" class="object-cover" />
            <AvatarFallback class="rounded-lg text-xs font-semibold">{{ fallback }}</AvatarFallback>
          </Avatar>
          <div class="min-w-0">
            <p class="text-sm font-semibold">{{ title }}</p>
            <p class="text-xs text-muted-foreground">{{ subtitle }}</p>
          </div>
        </div>
        <Button variant="link" size="sm" class="h-auto shrink-0 cursor-pointer p-0" @click="$emit('view')">
          View Details
          <ChevronRight class="size-4 shrink-0" />
        </Button>
      </div>
      <div class="flex gap-4 text-xs text-muted-foreground">
        <span v-if="showTotal" class="flex items-center gap-1.5">
          Total <span class="font-semibold tabular-nums text-foreground">{{ totals.total.toLocaleString() }}</span>
        </span>
        <span class="flex items-center gap-1.5">
          <span class="size-2.5 shrink-0 rounded-[2px] bg-chart-1" />
          Male <span class="font-semibold tabular-nums text-foreground">{{ totals.male.toLocaleString() }}</span>
        </span>
        <span class="flex items-center gap-1.5">
          <span class="size-2.5 shrink-0 rounded-[2px] bg-chart-2" />
          Female <span class="font-semibold tabular-nums text-foreground">{{ totals.female.toLocaleString() }}</span>
        </span>
      </div>
      <ChartContainer v-if="data.length > 0" :config="config" :cursor="true" class="aspect-auto min-h-0 w-full flex-1">
        <VisXYContainer :data="data" :height="220">
          <VisGroupedBar
            :x="(_d: GenderDataPoint, i: number) => i"
            :y="[(d: GenderDataPoint) => d.male, (d: GenderDataPoint) => d.female]"
            :color="[config.male.color!, config.female.color!]"
            :rounded-corners="4"
            :bar-padding="0.08"
            :group-padding="0.25"
          />
          <VisAxis type="y" :grid-line="true" :tick-line="false" :domain-line="false" :num-ticks="4" />
          <VisAxis
            type="x"
            :tick-format="formatTickYear(data)"
            :grid-line="false"
            :tick-line="false"
            :num-ticks="data.length"
          />
          <ChartCrosshair
            :template="componentToString(config, ChartTooltipContent, {
              labelFormatter: formatTooltipLabel(data),
            })"
            :color="() => 'transparent'"
          />
          <ChartTooltip />
        </VisXYContainer>
      </ChartContainer>
      <Empty v-else class="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyTitle>No data yet</EmptyTitle>
          <EmptyDescription>{{ emptyLabel }}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </CardContent>
  </Card>
</template>
