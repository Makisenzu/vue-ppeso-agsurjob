<script setup lang="ts">
import { computed } from 'vue'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import pgasLogo from '@/assets/images/agsur.png'
import gipLogo from '@/assets/images/gip.png'
import doleLogo from '@/assets/images/dole.png'
import { AlertTriangle, RefreshCw } from '@lucide/vue'
import GipBentoChartCard from './GipBentoChartCard.vue'
import { useGipDashboard } from '@/composables/peso/provincialPeso/useGipDashboard'
import { useGipFunding } from '@/composables/peso/provincialPeso/useGipFunding'
import { useTownScope } from '@/composables/peso/useTownScope'

const {
  pgasYearlyData,
  doleYearlyData,
  applicantsYearlyData,
  totalPgasYearly,
  totalDoleYearly,
  totalApplicantsYearly,
  pendingDecisionCount,
  expiringAppointmentsCount,
  expiredAppointmentsCount,
  isLoading,
  pgasConfig,
  doleConfig,
  applicantsConfig,
  townStats,
  provincialStats,
  navigateToDetails,
  navigateToPendingAppointments,
  navigateToApplicants,
  navigateToPriority,
  refreshDashboardData,
} = useGipDashboard()

// A Municipal PESO's interns are all DOLE-funded: no PGAS figures (migration 156)
const { isDoleOnly } = useGipFunding()
const fundsLabel = computed(() => (isDoleOnly.value ? 'DOLE' : 'PGAS and DOLE'))
// A Municipal PESO's GIP is one town: name it, no municipality columns or filters
const { isTownOffice, areaLabel } = useTownScope()
</script>

<template>
  <div class="flex flex-col gap-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Government Internship Program (GIP)</h1>
        <p class="text-sm text-muted-foreground">
          Deployed interns of {{ fundsLabel }}<template v-if="isTownOffice"> in {{ areaLabel }}</template>.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" class="cursor-pointer" @click="navigateToPriority">
          Priority Applicants
        </Button>
        <Button
          variant="outline"
          size="sm"
          class="cursor-pointer"
          :disabled="isLoading"
          @click="refreshDashboardData"
        >
          <RefreshCw :class="['size-4 shrink-0', isLoading && 'animate-spin']" />
          {{ isLoading ? 'Refreshing...' : 'Refresh Data' }}
        </Button>
      </div>
    </div>

    <!-- Appointment Renewal Attention -->
    <Alert v-if="pendingDecisionCount > 0" class="border-warning/40 bg-warning/10 *:[svg]:text-warning">
      <AlertTriangle />
      <AlertTitle>
        {{ pendingDecisionCount }} intern appointment{{ pendingDecisionCount > 1 ? 's' : '' }} need a renewal decision
      </AlertTitle>
      <AlertDescription>
        <p>
          <template v-if="expiredAppointmentsCount > 0">
            {{ expiredAppointmentsCount }} reached the end of term
          </template>
          <template v-if="expiredAppointmentsCount > 0 && expiringAppointmentsCount > 0"> and </template>
          <template v-if="expiringAppointmentsCount > 0">
            {{ expiringAppointmentsCount }} expiring within 30 days
          </template>.
          Evaluate interns to renew their appointment or conclude service.
        </p>
        <Button size="sm" class="mt-2 cursor-pointer" @click="navigateToPendingAppointments">
          Manage Appointments
        </Button>
      </AlertDescription>
    </Alert>

    <!-- Municipal PESO: DOLE interns only, as a bento of plain cards (two totals, two 2×2 charts, two totals) -->
    <template v-if="isDoleOnly">
      <div v-if="isLoading" class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-80 w-full rounded-xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-80 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
      </div>
      <div v-else class="grid grid-cols-2 gap-4 lg:auto-rows-[minmax(10rem,auto)] lg:grid-cols-4">
        <Card
          v-for="stat in townStats.slice(0, 2)"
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
        <GipBentoChartCard
          title="Intern Demographics"
          subtitle="DOLE interns per year, by gender"
          :data="doleYearlyData"
          :config="doleConfig"
          :totals="totalDoleYearly"
          empty-label="No DOLE interns yet"
          @view="navigateToDetails()"
        />
        <GipBentoChartCard
          title="GIP Applicants"
          subtitle="Applications per year, by gender"
          :data="applicantsYearlyData"
          :config="applicantsConfig"
          :totals="totalApplicantsYearly"
          empty-label="No applicants yet"
          @view="navigateToApplicants()"
        />
        <Card
          v-for="stat in townStats.slice(2)"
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
      </div>
    </template>

    <!-- Provincial PESO: both funds as a bento (PGAS chart beside four totals, then DOLE and applicants charts) -->
    <template v-else>
      <div v-if="isLoading" class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton class="col-span-2 row-span-2 h-full min-h-80 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="h-32 w-full rounded-xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-80 w-full rounded-xl" />
        <Skeleton class="col-span-2 row-span-2 h-full min-h-80 w-full rounded-xl" />
      </div>
      <div v-else class="grid grid-cols-2 gap-4 lg:auto-rows-[minmax(10rem,auto)] lg:grid-cols-4">
        <GipBentoChartCard
          title="GIP - PGAS"
          subtitle="Provincial Gov't of Agusan del Sur"
          :logo="pgasLogo"
          fallback="PGAS"
          :data="pgasYearlyData"
          :config="pgasConfig"
          :totals="totalPgasYearly"
          empty-label="No PGAS interns yet"
          @view="navigateToDetails('pgas')"
        />
        <Card
          v-for="stat in provincialStats"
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
        <GipBentoChartCard
          title="GIP - DOLE"
          subtitle="Department of Labor and Employment"
          :logo="doleLogo"
          fallback="DOLE"
          :data="doleYearlyData"
          :config="doleConfig"
          :totals="totalDoleYearly"
          empty-label="No DOLE interns yet"
          @view="navigateToDetails('dole')"
        />
        <GipBentoChartCard
          title="GIP Applicants"
          subtitle="Applications per year, by gender"
          :logo="gipLogo"
          fallback="GIP"
          :data="applicantsYearlyData"
          :config="applicantsConfig"
          :totals="totalApplicantsYearly"
          show-total
          empty-label="No applicants yet"
          @view="navigateToApplicants()"
        />
      </div>
    </template>
  </div>
</template>
