import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useGipStore } from '@/stores/peso/provincialPeso/gipStore'
import {
  pgasChartConfig,
  doleChartConfig,
  applicantsChartConfig,
  formatTickYear,
  formatTooltipLabel,
} from '@/helpers/peso/provincialPeso/gipHelper'
import { usePesoScope } from '@/composables/peso/usePesoScope'

export function useGipDashboard() {
  const { pesoRoute } = usePesoScope()
  const router = useRouter()
  const store = useGipStore()

  const {
    pgasYearlyData,
    doleYearlyData,
    applicantsYearlyData,
    totalPgasYearly,
    totalDoleYearly,
    totalApplicantsYearly,
    overallMaleInterns,
    overallFemaleInterns,
    isLoading,
    errorMessage,
    pendingDecisionCount,
    expiringAppointmentsCount,
    expiredAppointmentsCount,
  } = storeToRefs(store)

  const { fetchDashboardData, refreshDashboardData, fetchPendingDecisions } = store

  function navigateToDetails(program?: 'pgas' | 'dole') {
    router.push({
      name: pesoRoute('provincial-peso-gip-details'),
      query: program ? { program } : undefined,
    })
  }

  function navigateToPendingAppointments() {
    router.push({
      name: pesoRoute('provincial-peso-gip-details'),
    })
  }

  function navigateToApplicants(status?: string) {
    router.push({
      name: pesoRoute('provincial-peso-gip-applicants'),
      query: status ? { status } : undefined,
    })
  }

  function navigateToPriority() {
    router.push({
      name: pesoRoute('provincial-peso-gip-priority'),
    })
  }

  onMounted(() => {
    fetchDashboardData()
    void fetchPendingDecisions()
  })

  // ─── Municipal PESO: the page as a bento of plain cards (DOLE interns only, migration 156) ───
  /** The four totals around the two charts: first two above, last two below */
  const townStats = computed(() => [
    { id: 'interns', label: 'DOLE Interns', value: totalDoleYearly.value.total, hint: 'Deployed by your office', onClick: () => navigateToDetails() },
    { id: 'applicants', label: 'Applicants', value: totalApplicantsYearly.value.total, hint: 'Every GIP application', onClick: () => navigateToApplicants() },
    { id: 'male', label: 'Male Interns', value: overallMaleInterns.value, hint: 'All years', onClick: undefined },
    { id: 'female', label: 'Female Interns', value: overallFemaleInterns.value, hint: 'All years', onClick: undefined },
  ])

  // ─── Provincial PESO: the same bento with both funds (PGAS and DOLE) ───
  /** The four totals beside the PGAS chart: funds on top, sexes below */
  const provincialStats = computed(() => [
    { id: 'pgas', label: 'PGAS Interns', value: totalPgasYearly.value.total, hint: 'All years', onClick: () => navigateToDetails('pgas') },
    { id: 'dole', label: 'DOLE Interns', value: totalDoleYearly.value.total, hint: 'All years', onClick: () => navigateToDetails('dole') },
    { id: 'male', label: 'Male Interns', value: overallMaleInterns.value, hint: 'All years', onClick: undefined },
    { id: 'female', label: 'Female Interns', value: overallFemaleInterns.value, hint: 'All years', onClick: undefined },
  ])

  return {
    // Data & State
    pgasYearlyData,
    doleYearlyData,
    applicantsYearlyData,
    totalPgasYearly,
    totalDoleYearly,
    totalApplicantsYearly,
    overallMaleInterns,
    overallFemaleInterns,
    pendingDecisionCount,
    expiringAppointmentsCount,
    expiredAppointmentsCount,
    isLoading,
    errorMessage,

    // Chart Configuration & Formatters
    pgasConfig: pgasChartConfig,
    doleConfig: doleChartConfig,
    applicantsConfig: applicantsChartConfig,
    formatTickYear,
    formatTooltipLabel,
    townStats,
    provincialStats,

    // Navigation & Actions
    navigateToDetails,
    navigateToPendingAppointments,
    navigateToApplicants,
    navigateToPriority,
    fetchDashboardData,
    refreshDashboardData,
  }
}
