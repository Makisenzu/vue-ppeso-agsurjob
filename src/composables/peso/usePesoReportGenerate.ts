import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { format } from 'date-fns'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useMunicipalityLogo } from '@/composables/common/useMunicipalityLogo'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { findReport } from '@/helpers/peso/reportCatalog'
import { downloadReportExcel } from '@/helpers/peso/reportExcelHelper'
import { reportFileName } from '@/helpers/peso/reportExportHelper'
import { downloadReportPdf } from '@/helpers/peso/reportPdfHelper'
import { isEndBeforeStart, todayIso } from '@/helpers/common/dateRuleHelper'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'
import { LANDING_MUNICIPALITIES } from '@/types/common/siteContent'
import type { ReportFilters, ReportHeading, ReportOffice, ReportResult } from '@/types/peso/reports'

const WHOLE_PROVINCE = 'All municipalities'
/** Rows shown on screen; the downloads always carry every row */
const PREVIEW_LIMIT = 500

/**
 * One report's generate page: pick the period (and, for Provincial PESO, the municipality), generate it,
 * preview it, then download it as Excel or PDF. The report itself comes from reportCatalog.ts.
 */
export function usePesoReportGenerate() {
  const route = useRoute()
  const toast = useToastAlert()
  const { isMunicipal, municipality, pesoRoute } = usePesoScope()

  // The office making the report, for the downloads' letterhead: whichever town a Provincial PESO's report covers,
  // it is still Provincial PESO's
  const { logoUrl } = useMunicipalityLogo(municipality)
  const office = computed<ReportOffice>(() => ({ municipality: municipality.value || null, logoUrl: logoUrl.value }))

  const report = computed(() =>
    findReport(String(route.params.reportId ?? ''), isMunicipal.value ? 'municipal_peso' : 'provincial_peso')
  )
  const usesDateRange = computed(() => report.value?.usesDateRange !== false)

  // This month so far, the usual reporting period
  const filters = reactive({
    dateFrom: format(new Date(), 'yyyy-MM-01'),
    dateTo: todayIso(),
    municipality: WHOLE_PROVINCE,
  })
  const today = todayIso()
  const municipalityOptions = [WHOLE_PROVINCE, ...LANDING_MUNICIPALITIES.map((town) => town.name)]

  const dateError = computed(() => {
    if (!usesDateRange.value) return null
    if (!filters.dateFrom || !filters.dateTo) return 'Pick both dates of the period.'
    if (isEndBeforeStart(filters.dateFrom, filters.dateTo)) return 'The end date is before the start date.'
    return null
  })

  const result = ref<ReportResult | null>(null)
  const heading = ref<ReportHeading | null>(null)
  const isGenerating = ref(false)
  const loadError = ref<string | null>(null)
  const exporting = ref<'excel' | 'pdf' | null>(null)
  // A newer Generate wins: an older, slower response is dropped
  let sequence = 0

  /** What the report covers; a Municipal PESO is always its own town */
  const coverageTown = computed<string | null>(() =>
    isMunicipal.value ? municipality.value || null : filters.municipality === WHOLE_PROVINCE ? null : filters.municipality
  )

  // A result is for the filters it was made with: changing them clears it
  watch(
    () => [filters.dateFrom, filters.dateTo, filters.municipality, report.value?.id],
    () => {
      sequence++
      result.value = null
      heading.value = null
      loadError.value = null
      isGenerating.value = false
    }
  )

  async function generate() {
    const definition = report.value
    if (!definition || dateError.value) return

    const requestFilters: ReportFilters = {
      dateFrom: usesDateRange.value ? filters.dateFrom : '',
      dateTo: usesDateRange.value ? filters.dateTo : '',
      municipality: coverageTown.value,
    }
    const current = ++sequence
    isGenerating.value = true
    loadError.value = null
    try {
      const data = await definition.generate(requestFilters)
      if (current !== sequence) return
      result.value = data
      heading.value = {
        title: definition.title,
        coverage: isMunicipal.value ? null : requestFilters.municipality,
        period: usesDateRange.value
          ? `${formatDisplayDateInWords(requestFilters.dateFrom)} to ${formatDisplayDateInWords(requestFilters.dateTo)}`
          : `As of ${formatDisplayDateInWords(new Date())}`,
      }
    } catch (error) {
      if (current !== sequence) return
      loadError.value = error instanceof Error ? error.message : 'The report could not be generated.'
    } finally {
      if (current === sequence) isGenerating.value = false
    }
  }

  const fileName = computed(() =>
    reportFileName(
      report.value?.id ?? 'report',
      usesDateRange.value ? filters.dateFrom : null,
      usesDateRange.value ? filters.dateTo : null
    )
  )

  async function download(kind: 'excel' | 'pdf') {
    if (!result.value || !heading.value || exporting.value) return
    exporting.value = kind
    try {
      if (kind === 'excel') await downloadReportExcel(heading.value, result.value, fileName.value, office.value, report.value?.orientation)
      else await downloadReportPdf(heading.value, result.value, fileName.value, office.value, report.value?.orientation)
    } catch (error) {
      toast.error('Download failed', error instanceof Error ? error.message : 'The file could not be made.')
    } finally {
      exporting.value = null
    }
  }

  const previewRows = computed(() => result.value?.rows.slice(0, PREVIEW_LIMIT) ?? [])
  const hiddenRowCount = computed(() => Math.max((result.value?.rows.length ?? 0) - PREVIEW_LIMIT, 0))

  return {
    report,
    usesDateRange,
    isMunicipal,
    filters,
    today,
    municipalityOptions,
    dateError,
    result,
    heading,
    previewRows,
    hiddenRowCount,
    isGenerating,
    loadError,
    exporting,
    generate,
    downloadExcel: () => download('excel'),
    downloadPdf: () => download('pdf'),
    catalogRoute: computed(() => ({ name: pesoRoute('provincial-peso-reports') })),
  }
}
