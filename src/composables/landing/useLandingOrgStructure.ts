import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useSiteContentStore } from '@/stores/common/siteContentStore'
import { ORG_EMPLOYMENT_STATUS_LABELS, type OrgChartStatus } from '@/types/common/siteContent'

export interface LandingPesoStatusStyle {
  label: string
  /** Card border in the status color (also the legend's swatch) */
  border: string
}

// Legend colors are tokens in style.css (--org-*), following the office's own staffing pattern chart
const STATUS_STYLES: Record<OrgChartStatus, LandingPesoStatusStyle> = {
  elected: { label: ORG_EMPLOYMENT_STATUS_LABELS.elected, border: 'border-org-elected' },
  permanent: { label: ORG_EMPLOYMENT_STATUS_LABELS.permanent, border: 'border-org-permanent' },
  casual: { label: ORG_EMPLOYMENT_STATUS_LABELS.casual, border: 'border-org-casual' },
  job_order: { label: ORG_EMPLOYMENT_STATUS_LABELS.job_order, border: 'border-org-job-order' },
  vacant: { label: 'Vacant', border: 'border-dashed border-muted-foreground/60' },
}

const LEGEND = Object.values(STATUS_STYLES)

/**
 * About → Organizational Structure (/org-structure, and the applicant's copy): the Provincial PESO's
 * organizational structure and staffing pattern, managed in Site Contents → Organizational chart (migration 052).
 */
export function useLandingOrgStructure() {
  const store = useSiteContentStore()
  const { orgChart, isOrgChartLoading, isOrgChartLoaded } = storeToRefs(store)

  onMounted(() => {
    void store.loadOrgChart()
  })

  return {
    chartTitle: 'Provincial Public Employment Service Office',
    chartDescription: 'Organizational Structure and Staffing Pattern.',
    orgChart,
    // Loading finished without a chart: it failed to load
    isUnavailable: computed(() => isOrgChartLoaded.value && !isOrgChartLoading.value && !orgChart.value),
    legend: LEGEND,
    statusStyles: STATUS_STYLES,
  }
}
