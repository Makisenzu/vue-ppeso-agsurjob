import { defineStore } from 'pinia'
import { ref, computed, shallowRef, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import type {
  ApplicantStatusDataPoint,
  GenderDataPoint,
  GipApplicantInsert,
  GipApplicantRecord,
  GipPriorityApplicantRecord,
  GipInsert,
  GipInternRecord,
  GipProgram,
  LpiiDataPoint,
  GipRenewAppointmentPayload,
  GipConcludeAppointmentPayload,
  GipApplicantReviewPayload,
  GipApplicantPageQuery,
  GipInternPageQuery,
  GipPriorityPageQuery,
  GipPrioritySummary,
} from '@/types/peso/provincialPeso/gip'
import type { GipApplicantDocumentMap } from '@/types/common/gipProgram'
import { gipDocumentService } from '@/services/common/gipDocumentService'
import {
  gipService,
  GIP_YEARLY_DEMOGRAPHICS_CACHE_KEY,
} from '@/services/peso/provincialPeso/gipService'
import { getPersistentCacheValue } from '@/helpers/common/persistentCache'
import { fetchEveryPage } from '@/helpers/common/supabasePaging'
import { pageWindow } from '@/composables/common/usePageNumbers'
import {
  LPII_CONFIG,
  computeApplicantStatusBreakdown,
  exportGipApplicantsCsv,
  exportGipInternsCsv,
  exportPriorityApplicantsCsv,
  withCurrentYear,
} from '@/helpers/peso/provincialPeso/gipHelper'
import { useToastAlert } from '@/composables/common/useToastAlert'

// In-memory only: cleared on every page load (Ctrl+R / F5), so each dataset revalidates against the database once per load
const revalidatedThisPageLoad = new Set<'dashboard'>()

export const useGipStore = defineStore('gipStore', () => {
  const toastAlert = useToastAlert()

  // ─── Demographic State (Dashboard) ───
  const pgasYearlyData = ref<GenderDataPoint[]>([])
  const doleYearlyData = ref<GenderDataPoint[]>([])
  const applicantsYearlyData = ref<GenderDataPoint[]>([])

  // ─── LPII State (Details) ───
  const pgasLpiiData = ref<LpiiDataPoint[]>([])
  const doleLpiiData = ref<LpiiDataPoint[]>([])

  // ─── Intern Records State (Details Table) ───
  // Only the page on screen; the filters, paging and counts run in the database (migration 204)
  const interns = shallowRef<GipInternRecord[]>([])
  /** Interns matching the filters */
  const internTotal = ref<number>(0)
  /** Every intern the office reads, and the appointments ending within 30 days / already ended */
  const internPoolTotal = ref<number>(0)
  const expiringAppointmentsCount = ref<number>(0)
  const expiredAppointmentsCount = ref<number>(0)
  const internYears = ref<number[]>([])
  /** Interns read so far, by id: selections from other pages, an intern's own page, an appointment record */
  const loadedInterns = shallowRef<Map<string, GipInternRecord>>(new Map())

  // ─── UI & Async Flags ───
  const isLoading = ref<boolean>(false)
  const isSubmitting = ref<boolean>(false)
  const errorMessage = ref<string | null>(null)
  const isUpdatingIntern = ref<boolean>(false)
  const isAddInternModalOpen = ref<boolean>(false)

  // ─── Appointment Renewal State (form lives on its own page) ───
  const isSubmittingRenewal = ref<boolean>(false)

  // ─── Filter & Pagination State ───
  const searchQuery = ref<string>('')
  const selectedProgram = ref<GipProgram>('ALL')
  const selectedLpiiFilter = ref<string>('ALL')
  const selectedYearFilter = ref<string>('ALL')
  const selectedGenderFilter = ref<string>('ALL')
  const selectedStatusFilter = ref<string>('ALL')
  const selectedAppointmentFilter = ref<string>('ALL')
  const currentPage = ref<number>(1)
  const pageSize = ref<number>(8)

  // Reset pagination when filters change
  watch(
    [
      searchQuery,
      selectedProgram,
      selectedLpiiFilter,
      selectedYearFilter,
      selectedGenderFilter,
      selectedStatusFilter,
      selectedAppointmentFilter,
    ],
    () => {
      currentPage.value = 1
    }
  )

  // ─── Computed: Available Batch Years ───
  const availableYears = computed<number[]>(() => withCurrentYear(internYears.value))

  // ─── Computed: Dashboard Totals ───
  const totalPgasYearly = computed(() => {
    const male = pgasYearlyData.value.reduce((acc, curr) => acc + curr.male, 0)
    const female = pgasYearlyData.value.reduce((acc, curr) => acc + curr.female, 0)
    return { male, female, total: male + female }
  })

  const totalDoleYearly = computed(() => {
    const male = doleYearlyData.value.reduce((acc, curr) => acc + curr.male, 0)
    const female = doleYearlyData.value.reduce((acc, curr) => acc + curr.female, 0)
    return { male, female, total: male + female }
  })

  const totalApplicantsYearly = computed(() => {
    const male = applicantsYearlyData.value.reduce((acc, curr) => acc + curr.male, 0)
    const female = applicantsYearlyData.value.reduce((acc, curr) => acc + curr.female, 0)
    return { male, female, total: male + female }
  })

  const overallMaleInterns = computed(
    () => totalPgasYearly.value.male + totalDoleYearly.value.male
  )

  const overallFemaleInterns = computed(
    () => totalPgasYearly.value.female + totalDoleYearly.value.female
  )

  // ─── Computed: LPII Breakdown ───
  const overallLpiiData = computed<LpiiDataPoint[]>(() => {
    const pgasLowland = pgasLpiiData.value.find((i) => i.category === 'LOWLAND')?.count ?? 0
    const doleLowland = doleLpiiData.value.find((i) => i.category === 'LOWLAND')?.count ?? 0
    const pgasUpland = pgasLpiiData.value.find((i) => i.category === 'UPLAND')?.count ?? 0
    const doleUpland = doleLpiiData.value.find((i) => i.category === 'UPLAND')?.count ?? 0
    const pgasWetland = pgasLpiiData.value.find((i) => i.category === 'WETLAND')?.count ?? 0
    const doleWetland = doleLpiiData.value.find((i) => i.category === 'WETLAND')?.count ?? 0

    return [
      {
        category: 'LOWLAND',
        label: 'Lowland',
        count: pgasLowland + doleLowland,
        color: LPII_CONFIG.LOWLAND.color,
        description: 'Plains, valleys, and municipal center barangays',
      },
      {
        category: 'UPLAND',
        label: 'Upland',
        count: pgasUpland + doleUpland,
        color: LPII_CONFIG.UPLAND.color,
        description: 'Highland ridges and interior forest barangays',
      },
      {
        category: 'WETLAND',
        label: 'Wetland',
        count: pgasWetland + doleWetland,
        color: LPII_CONFIG.WETLAND.color,
        description: 'Agusan Marsh wildlife buffer & river basin communities',
      },
    ]
  })

  const totalOverallLpii = computed(() =>
    overallLpiiData.value.reduce((sum, item) => sum + item.count, 0)
  )

  const totalPgasLpii = computed(() =>
    pgasLpiiData.value.reduce((sum, item) => sum + item.count, 0)
  )

  const totalDoleLpii = computed(() =>
    doleLpiiData.value.reduce((sum, item) => sum + item.count, 0)
  )

  // ─── Computed: Appointment Expiration & Action Metrics ───
  const pendingDecisionCount = computed(() => {
    return expiringAppointmentsCount.value + expiredAppointmentsCount.value
  })

  const totalPages = computed(() => Math.ceil(internTotal.value / pageSize.value) || 1)
  const visiblePages = computed(() => pageWindow(currentPage.value, totalPages.value))

  // ─── Intern registry: one page from the database ───
  const filterValue = (value: string) => (value && value !== 'ALL' ? value.trim() : '')

  const currentInternQuery = (): GipInternPageQuery => ({
    search: searchQuery.value.trim(),
    program: filterValue(selectedProgram.value),
    lpii: filterValue(selectedLpiiFilter.value),
    year: Number(filterValue(selectedYearFilter.value)) || null,
    gender: filterValue(selectedGenderFilter.value),
    status: filterValue(selectedStatusFilter.value),
    appointment: filterValue(selectedAppointmentFilter.value),
    pageIndex: Math.max(currentPage.value - 1, 0),
    pageSize: pageSize.value,
  })

  const rememberInterns = (records: GipInternRecord[]) => {
    if (records.length === 0) return
    const next = new Map(loadedInterns.value)
    for (const record of records) next.set(record.id, record)
    loadedInterns.value = next
  }
  const forgetInterns = (ids: string[]) => {
    const next = new Map(loadedInterns.value)
    for (const id of ids) next.delete(id)
    loadedInterns.value = next
  }

  const findIntern = (id: string): GipInternRecord | null => loadedInterns.value.get(id) ?? null

  /** Reads interns by id, whatever page or filter they are on */
  const loadInterns = async (ids: string[]) => {
    rememberInterns(await gipService.fetchInternsByIds(ids))
  }

  /** An intern's own page opened by URL */
  const openInternById = async (id: string) => {
    isLoading.value = true
    try {
      await loadInterns([id])
    } catch (err: any) {
      toastAlert.error('Error Loading Details', err.message || 'Failed to load the GIP intern.')
    } finally {
      isLoading.value = false
    }
  }

  // A slow answer for older filters can't replace a newer one; whoever asked for it waits for the newer one
  let internPageSequence = 0
  let internPageRequest: Promise<void> = Promise.resolve()

  const loadInternPage = (): Promise<void> => {
    const sequence = ++internPageSequence
    internPageRequest = gipService.fetchInternPage(currentInternQuery()).then(
      (page) => {
        if (sequence !== internPageSequence) return internPageRequest
        // The last rows of the last page were deleted: step back
        if (page.rows.length === 0 && currentPage.value > 1) {
          currentPage.value--
          return loadInternPage()
        }
        interns.value = page.rows
        internTotal.value = page.total
        rememberInterns(page.rows)
      },
      (error) => {
        if (sequence !== internPageSequence) return internPageRequest
        throw error
      },
    )
    return internPageRequest
  }

  const loadInternSummary = async () => {
    const summary = await gipService.fetchInternSummary()
    internPoolTotal.value = summary.total
    expiringAppointmentsCount.value = summary.expiring
    expiredAppointmentsCount.value = summary.expired
    internYears.value = summary.years
    pgasLpiiData.value = summary.lpii.pgas
    doleLpiiData.value = summary.lpii.dole
  }

  /** The dashboard's pending-decision notice; the dashboard itself still works without it */
  const fetchPendingDecisions = async () => {
    try {
      await loadInternSummary()
    } catch (err) {
      console.error('[gipStore] Failed to load the intern summary:', err)
    }
  }

  // Filters and paging read the matching page; typing waits for a pause
  const reloadInternPage = async () => {
    try {
      await loadInternPage()
    } catch (err: any) {
      toastAlert.error('Error Loading Details', err.message || 'Failed to load GIP interns.')
    }
  }
  const reloadInternPageDebounced = useDebounceFn(reloadInternPage, 300)
  watch(searchQuery, () => {
    void reloadInternPageDebounced()
  })
  watch(
    [
      selectedProgram,
      selectedLpiiFilter,
      selectedYearFilter,
      selectedGenderFilter,
      selectedStatusFilter,
      selectedAppointmentFilter,
      currentPage,
      pageSize,
    ],
    () => {
      void reloadInternPage()
    }
  )

  // ─── Actions ───
  const fetchDashboardData = async (forceRefresh = false) => {
    errorMessage.value = null

    // 1. Instant Cache Hydration (stale-while-revalidate)
    if (!forceRefresh) {
      const cached = getPersistentCacheValue<{
        pgas: GenderDataPoint[]
        dole: GenderDataPoint[]
        applicants: GenderDataPoint[]
      }>(GIP_YEARLY_DEMOGRAPHICS_CACHE_KEY)

      if (cached !== null) {
        pgasYearlyData.value = cached.pgas
        doleYearlyData.value = cached.dole
        applicantsYearlyData.value = cached.applicants
      }
      isLoading.value = cached === null
    } else {
      isLoading.value = true
    }

    const bypassCache = forceRefresh || !revalidatedThisPageLoad.has('dashboard')

    try {
      const yearly = await gipService.fetchYearlyDemographics(bypassCache)
      pgasYearlyData.value = [...yearly.pgas]
      doleYearlyData.value = [...yearly.dole]
      applicantsYearlyData.value = [...yearly.applicants]
      revalidatedThisPageLoad.add('dashboard')
      if (forceRefresh) {
        toastAlert.success('Data Refreshed', 'GIP demographic data has been refreshed.')
      }
    } catch (err: any) {
      const msg = err.message || 'Failed to load GIP dashboard demographic data.'
      errorMessage.value = msg
      toastAlert.error('Error Loading Data', msg)
    } finally {
      isLoading.value = false
    }
  }

  const refreshDashboardData = async () => {
    await fetchDashboardData(true)
  }

  const fetchDetailsData = async (forceRefresh = false) => {
    errorMessage.value = null

    // The last page stays on screen while it is read again
    isLoading.value = forceRefresh || interns.value.length === 0

    try {
      await Promise.all([loadInternPage(), loadInternSummary()])
      if (forceRefresh) {
        toastAlert.success('Data Refreshed', 'GIP details and registry data refreshed.')
      }
    } catch (err: any) {
      const msg = err.message || 'Failed to load GIP details and registry data.'
      errorMessage.value = msg
      toastAlert.error('Error Loading Details', msg)
    } finally {
      isLoading.value = false
    }
  }

  const refreshDetailsData = async () => {
    await fetchDetailsData(true)
  }

  const createGipApplication = async (payload: GipApplicantInsert) => {
    isSubmitting.value = true
    try {
      await gipService.createGipApplicant(payload)
      toastAlert.success('Application Submitted', 'GIP Application created successfully.')
      await fetchDetailsData()
    } catch (err: any) {
      toastAlert.error('Submission Failed', err.message || 'Could not submit GIP application.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const createGipDeployment = async (payload: GipInsert) => {
    isSubmitting.value = true
    try {
      await gipService.createGip(payload)
      toastAlert.success('GIP Deployed', 'Intern record deployed successfully.')
      await fetchDetailsData()
    } catch (err: any) {
      toastAlert.error('Deployment Failed', err.message || 'Could not deploy intern.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const setSelectedProgram = (prog: GipProgram) => {
    selectedProgram.value = prog
  }

  const resetFilters = () => {
    searchQuery.value = ''
    selectedLpiiFilter.value = 'ALL'
    selectedYearFilter.value = 'ALL'
    selectedGenderFilter.value = 'ALL'
    selectedStatusFilter.value = 'ALL'
  }

  const updateGipIntern = async (payload: {
    id: string
    program: 'PGAS' | 'DOLE'
    assignedOffice: string
    supervisor?: string
    stipend?: string
    period?: string
    status: string
    applicationId?: string
    /** The current term: its program, office, supervisor and stipend follow the edit */
    appointmentId?: string
    /** Only a changed period moves the term's dates */
    periodChanged?: boolean
  }) => {
    isUpdatingIntern.value = true
    try {
      const parts = [`[${payload.program}] ${payload.assignedOffice}`]
      if (payload.supervisor) parts.push(`Supervisor: ${payload.supervisor}`)
      if (payload.period) parts.push(`Period: ${payload.period}`)
      if (payload.stipend) parts.push(`Stipend: ${payload.stipend}`)
      const fullRemarks = parts.join(' | ')

      await gipService.updateGip(payload.id, {
        status: payload.status,
        remarks: fullRemarks,
      })

      if (payload.appointmentId && !payload.appointmentId.startsWith('synthetic-')) {
        await gipService.updateAppointmentTerm(payload.appointmentId, {
          program: payload.program,
          assignedOffice: payload.assignedOffice,
          supervisor: payload.supervisor,
          stipend: payload.stipend,
          period: payload.periodChanged ? payload.period : undefined,
        })
      }

      if (payload.applicationId) {
        try {
          await gipService.updateGipApplicant(payload.applicationId, {
            status: payload.status === 'Active' ? 'Approved' : payload.status,
          })
        } catch (appErr) {
          console.warn('[gipStore] Could not update applicant status:', appErr)
        }
      }

      toastAlert.success('Intern Updated', 'Intern deployment details updated successfully.')

      // Read again so the registry and the intern's page reflect the change
      await Promise.all([fetchDetailsData(true), loadInterns([payload.id])])
    } catch (err: any) {
      toastAlert.error('Update Failed', err.message || 'Could not update GIP intern.')
      throw err
    } finally {
      isUpdatingIntern.value = false
    }
  }

  const openAddInternModal = () => {
    isAddInternModalOpen.value = true
  }

  const closeAddInternModal = () => {
    isAddInternModalOpen.value = false
  }

  // Interns just deployed (single or bulk): the page they land on opens their Appointment Record
  const pendingAppointmentRecordIds = ref<string[]>([])

  const deployInternFromApplicant = async (payload: {
    applicationId: string
    program: 'PGAS' | 'DOLE'
    assignedOffice: string
    supervisor?: string
    stipend?: string
    period?: string
    status?: string
    remarks?: string
  }) => {
    isSubmitting.value = true
    try {
      const gip = await gipService.deployGipIntern(payload)
      pendingAppointmentRecordIds.value = [gip.id]
      toastAlert.success('GIP Intern Deployed', 'Intern has been successfully deployed and registered.')
      isAddInternModalOpen.value = false
      await Promise.all([fetchDetailsData(), fetchApplicantsData()])
    } catch (err: any) {
      toastAlert.error('Deployment Failed', err.message || 'Could not deploy GIP intern.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const bulkDeployInternsFromApplicants = async (
    applicationIds: string[],
    payload: {
      program: 'PGAS' | 'DOLE'
      assignedOffice: string
      supervisor?: string
      stipend?: string
      period?: string
      status?: string
      remarks?: string
    }
  ) => {
    if (applicationIds.length === 0) return { successCount: 0, skippedCount: 0, failedCount: 0, errors: [], deployedIds: [] }
    isSubmitting.value = true
    try {
      const result = await gipService.bulkDeployGipInterns(applicationIds, payload)
      pendingAppointmentRecordIds.value = result.deployedIds
      const extras = [
        result.skippedCount > 0 ? `${result.skippedCount} already deployed` : '',
        result.failedCount > 0 ? `${result.failedCount} failed` : '',
      ].filter(Boolean)
      if (result.successCount > 0) {
        toastAlert.success(
          'Bulk Deployment Completed',
          `Successfully deployed ${result.successCount} intern${result.successCount > 1 ? 's' : ''}.` +
            (extras.length > 0 ? ` (${extras.join(', ')})` : '')
        )
      } else {
        toastAlert.error(
          'Bulk Deployment Failed',
          result.errors[0] || (result.skippedCount > 0 ? 'All selected applicants are already deployed.' : 'Could not deploy selected applicants.')
        )
      }
      await Promise.all([fetchDetailsData(true), fetchApplicantsData(true)])
      return result
    } catch (err: any) {
      toastAlert.error('Bulk Deployment Error', err.message || 'Could not complete bulk deployment.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  /** Every intern matching the filters (not just this page), as CSV */
  const exportCsv = async () => {
    try {
      const query = currentInternQuery()
      const all = await fetchEveryPage((page) => gipService.fetchInternPage({ ...query, ...page }))
      exportGipInternsCsv(all, selectedProgram.value)
      toastAlert.success('Export Successful', 'GIP Interns list exported as CSV.')
    } catch {
      toastAlert.error('Export Failed', 'Failed to export GIP Interns list.')
    }
  }

  // ─── Applicant Records State (Applicants Table & Donut Charts) ───
  // Only the page on screen; the filters, order, paging and counts run in the database (migration 164)
  const applicants = ref<GipApplicantRecord[]>([])
  /** Applicants matching the filters */
  const applicantTotal = ref<number>(0)
  /** Every GIP applicant (the registry is empty when 0) */
  const applicantPoolTotal = ref<number>(0)
  const applicantStatusData = ref<ApplicantStatusDataPoint[]>(computeApplicantStatusBreakdown([]))
  const applicantOverallLpiiData = ref<LpiiDataPoint[]>([])
  const applicantMaleLpiiData = ref<LpiiDataPoint[]>([])
  const applicantFemaleLpiiData = ref<LpiiDataPoint[]>([])
  const applicantSummaryYears = ref<number[]>([])
  const selectedApplicant = ref<GipApplicantRecord | null>(null)
  const isApplicantDetailsModalOpen = ref<boolean>(false)
  const isAddApplicantModalOpen = ref<boolean>(false)
  const isBatchUploadModalOpen = ref<boolean>(false)

  // ─── Edit Applicant Status & Documents State ───
  const applicantToEdit = ref<GipApplicantRecord | null>(null)
  const isEditApplicantDialogOpen = ref<boolean>(false)
  const isSavingApplicantReview = ref<boolean>(false)
  /** Soft copies the applicant uploaded from the GIP page (migration 060), per document name */
  const applicantToEditDocuments = ref<GipApplicantDocumentMap>({})
  const isLoadingApplicantDocuments = ref<boolean>(false)

  // ─── Priority Applicants Ranking State (one page; ranked in the database) ───
  const priorityApplicants = ref<GipPriorityApplicantRecord[]>([])
  const priorityTotal = ref<number>(0)
  const prioritySummary = ref<GipPrioritySummary>({ total: 0, maxScore: 0, avgScore: 0, highCount: 0, municipalities: [] })
  const isPriorityModalOpen = ref<boolean>(false)
  const isPriorityLoading = ref<boolean>(false)

  // ─── Applicant Filter & Pagination State ───
  const applicantSearchQuery = ref<string>('')
  const applicantStatusTab = ref<string>('ALL')
  const applicantLpiiFilter = ref<string>('ALL')
  const applicantMonthFilter = ref<string>('ALL')
  const applicantYearFilter = ref<string>('ALL')
  const applicantGenderFilter = ref<string>('ALL')
  const applicantStatusFilter = ref<string>('ALL')
  const applicantCurrentPage = ref<number>(1)
  const applicantPageSize = ref<number>(8)

  // Reset applicant pagination when filters change
  watch(
    [
      applicantSearchQuery,
      applicantStatusTab,
      applicantLpiiFilter,
      applicantMonthFilter,
      applicantYearFilter,
      applicantGenderFilter,
      applicantStatusFilter,
    ],
    () => {
      applicantCurrentPage.value = 1
    }
  )

  // ─── Computed: Applicant Totals & LPII ───
  const applicantAvailableYears = computed<number[]>(() => {
    const years = new Set<number>([new Date().getFullYear(), ...applicantSummaryYears.value])
    return Array.from(years).sort((a, b) => b - a)
  })

  const totalApplicantStatus = computed<number>(() =>
    applicantStatusData.value.reduce((sum, item) => sum + item.count, 0)
  )

  const totalOverallApplicantLpii = computed<number>(() =>
    applicantOverallLpiiData.value.reduce((sum, item) => sum + item.count, 0)
  )

  const totalMaleApplicantLpii = computed<number>(() =>
    applicantMaleLpiiData.value.reduce((sum, item) => sum + item.count, 0)
  )

  const totalFemaleApplicantLpii = computed<number>(() =>
    applicantFemaleLpiiData.value.reduce((sum, item) => sum + item.count, 0)
  )

  /** The page on screen (kept under both names the pages use) */
  const filteredApplicants = computed<GipApplicantRecord[]>(() => applicants.value)
  const paginatedApplicants = computed<GipApplicantRecord[]>(() => applicants.value)

  const totalApplicantPages = computed<number>(
    () => Math.ceil(applicantTotal.value / applicantPageSize.value) || 1
  )

  const visibleApplicantPages = computed(() => pageWindow(applicantCurrentPage.value, totalApplicantPages.value))

  const optionValue = (value: string) => (value && value !== 'ALL' ? value : '')

  /**
   * The registry filters as a database query; null when the status tab and the status dropdown ask for
   * two different statuses (nothing can match both).
   */
  const currentApplicantQuery = (page = applicantCurrentPage.value, pageSize = applicantPageSize.value): GipApplicantPageQuery | null => {
    const tab = optionValue(applicantStatusTab.value).trim()
    const dropdown = optionValue(applicantStatusFilter.value).trim()
    if (tab && dropdown && tab.toUpperCase() !== dropdown.toUpperCase()) return null
    const month = Number(optionValue(applicantMonthFilter.value))
    const year = Number(optionValue(applicantYearFilter.value))
    return {
      search: applicantSearchQuery.value.trim(),
      status: tab || dropdown,
      lpii: optionValue(applicantLpiiFilter.value),
      month: month || null,
      year: year || null,
      gender: optionValue(applicantGenderFilter.value),
      pageIndex: Math.max(page - 1, 0),
      pageSize,
    }
  }

  // Incremented per page fetch so a slow answer for older filters can't replace a newer one
  let applicantPageSequence = 0

  const loadApplicantPage = async () => {
    const sequence = ++applicantPageSequence
    const query = currentApplicantQuery()
    if (!query) {
      applicants.value = []
      applicantTotal.value = 0
      return
    }
    const page = await gipService.fetchApplicantPage(query)
    if (sequence !== applicantPageSequence) return
    applicants.value = page.rows
    applicantTotal.value = page.total
  }

  const loadApplicantSummary = async () => {
    const summary = await gipService.fetchApplicantSummary()
    applicantPoolTotal.value = summary.total
    applicantStatusData.value = summary.statusData
    applicantOverallLpiiData.value = summary.lpii.overall
    applicantMaleLpiiData.value = summary.lpii.male
    applicantFemaleLpiiData.value = summary.lpii.female
    applicantSummaryYears.value = summary.years
  }

  /** The registry page on screen and the donuts; forceRefresh shows the "refreshed" toast, silent hides the loading state */
  const fetchApplicantsData = async (forceRefresh = false, silent = false) => {
    errorMessage.value = null
    if (!silent) isLoading.value = true
    try {
      await Promise.all([loadApplicantPage(), loadApplicantSummary()])
      if (forceRefresh && !silent) {
        toastAlert.success('Data Refreshed', 'GIP applicants registry refreshed.')
      }
    } catch (err: any) {
      const msg = err.message || 'Failed to load GIP applicants and demographic registry.'
      if (silent) {
        console.error('[gipStore] Background applicant sync failed:', err)
      } else {
        errorMessage.value = msg
        toastAlert.error('Error Loading Applicants', msg)
      }
    } finally {
      if (!silent) isLoading.value = false
    }
  }

  // Filters and paging read the matching page from the database; typing waits for a pause
  const reloadApplicantPage = async () => {
    try {
      await loadApplicantPage()
    } catch (err: any) {
      toastAlert.error('Error Loading Applicants', err.message || 'Failed to load GIP applicants.')
    }
  }
  const reloadApplicantPageDebounced = useDebounceFn(reloadApplicantPage, 300)
  watch(applicantSearchQuery, () => {
    void reloadApplicantPageDebounced()
  })
  watch(
    [
      applicantStatusTab,
      applicantLpiiFilter,
      applicantMonthFilter,
      applicantYearFilter,
      applicantGenderFilter,
      applicantStatusFilter,
      applicantCurrentPage,
      applicantPageSize,
    ],
    () => {
      void reloadApplicantPage()
    }
  )

  /** GIP applicants by application or registry id (details opened by URL, a selection across pages) */
  const loadApplicantsByIds = async (ids: string[]): Promise<GipApplicantRecord[]> => {
    try {
      return await gipService.fetchApplicantsByIds(ids)
    } catch (err: any) {
      toastAlert.error('Error Loading Applicants', err.message || 'Failed to load GIP applicants.')
      return []
    }
  }

  const fetchDeployedApplicationIds = (applicationIds: string[]) => gipService.fetchDeployedApplicationIds(applicationIds)

  /** A page of applicants for a picker (Deploy Intern), without touching the registry page */
  const fetchApplicantPickerPage = (query: GipApplicantPageQuery) => gipService.fetchApplicantPage(query)

  // ─── Priority ranking ───
  let priorityQuery: GipPriorityPageQuery = { pageIndex: 0, pageSize: 10 }
  let priorityPageSequence = 0

  /** One page of the ranking (the last one again when no query is given) and its totals */
  const fetchPriorityApplicants = async (forceRefresh = false, query: GipPriorityPageQuery = priorityQuery) => {
    priorityQuery = { ...query }
    const sequence = ++priorityPageSequence
    isPriorityLoading.value = true
    try {
      const [page, summary] = await Promise.all([
        gipService.fetchPriorityPage(priorityQuery),
        gipService.fetchPrioritySummary(),
      ])
      if (sequence !== priorityPageSequence) return
      priorityApplicants.value = page.rows
      priorityTotal.value = page.total
      prioritySummary.value = summary
      if (forceRefresh) toastAlert.success('Data Refreshed', 'GIP priority ranking refreshed.')
    } catch (err: any) {
      console.error('[gipStore] Failed to load priority applicants:', err)
      toastAlert.error('Error Loading Priority Applicants', err.message || 'Could not load priority applicants.')
    } finally {
      if (sequence === priorityPageSequence) isPriorityLoading.value = false
    }
  }

  const openPriorityModal = async () => {
    isPriorityModalOpen.value = true
    if (priorityApplicants.value.length === 0) {
      await fetchPriorityApplicants()
    }
  }

  const closePriorityModal = () => {
    isPriorityModalOpen.value = false
  }

  /** Every applicant in the ranking that matches the current filters, as CSV */
  const exportPriorityCsv = async () => {
    try {
      const query = priorityQuery
      const all = await fetchEveryPage((page) => gipService.fetchPriorityPage({ ...query, ...page }))
      exportPriorityApplicantsCsv(all)
      toastAlert.success('Export Successful', 'GIP Priority Applicants Ranking exported as CSV.')
    } catch {
      toastAlert.error('Export Failed', 'Failed to export GIP Priority Applicants Ranking.')
    }
  }

  const refreshApplicantsData = async () => {
    await fetchApplicantsData(true)
  }

  const openApplicantDetails = (app: GipApplicantRecord) => {
    selectedApplicant.value = app
    isApplicantDetailsModalOpen.value = true
  }

  const closeApplicantDetails = () => {
    isApplicantDetailsModalOpen.value = false
  }

  const resetApplicantFilters = () => {
    applicantSearchQuery.value = ''
    applicantStatusTab.value = 'ALL'
    applicantLpiiFilter.value = 'ALL'
    applicantMonthFilter.value = 'ALL'
    applicantYearFilter.value = 'ALL'
    applicantGenderFilter.value = 'ALL'
    applicantStatusFilter.value = 'ALL'
  }

  const openAddApplicantModal = () => {
    isAddApplicantModalOpen.value = true
  }

  const closeAddApplicantModal = () => {
    isAddApplicantModalOpen.value = false
  }

  const openEditApplicantDialog = (app: GipApplicantRecord) => {
    applicantToEdit.value = app
    isEditApplicantDialogOpen.value = true
    void loadApplicantToEditDocuments(app.id)
  }

  // No toast on failure: the checklist still works without the file links
  const loadApplicantToEditDocuments = async (applicationId: string) => {
    applicantToEditDocuments.value = {}
    isLoadingApplicantDocuments.value = true
    try {
      const documents = await gipDocumentService.fetchDocuments(applicationId)
      if (applicantToEdit.value?.id === applicationId) applicantToEditDocuments.value = documents
    } catch (error) {
      console.error(error)
    } finally {
      isLoadingApplicantDocuments.value = false
    }
  }

  const closeEditApplicantDialog = () => {
    isEditApplicantDialogOpen.value = false
    applicantToEdit.value = null
  }

  // Patch the edited row in place so the table updates without a loading state
  const applyApplicantReviewLocally = (payload: GipApplicantReviewPayload) => {
    const patch = (a: GipApplicantRecord): GipApplicantRecord => {
      const isHired = ['hired', 'deployed'].includes((a.status || '').trim().toLowerCase())
      const status = isHired ? a.status : payload.status
      const docs = [...payload.documentsSubmitted]
      return {
        ...a,
        status,
        documentsSubmitted: docs,
        rawApplication: a.rawApplication
          ? { ...a.rawApplication, status, document_submitted: docs.length > 0 ? docs : null }
          : a.rawApplication,
        rawApplicant: a.rawApplicant
          ? { ...a.rawApplicant, documents_submitted: docs.length > 0 ? docs : null }
          : a.rawApplicant,
      }
    }

    applicants.value = applicants.value.map((a) => (a.id === payload.applicationId ? patch(a) : a))
    if (selectedApplicant.value?.id === payload.applicationId) {
      selectedApplicant.value = patch(selectedApplicant.value)
    }
  }

  const updateApplicantReview = async (payload: GipApplicantReviewPayload): Promise<boolean> => {
    isSavingApplicantReview.value = true
    try {
      await gipService.updateGipApplicantReview(payload)
      applyApplicantReviewLocally(payload)
      toastAlert.success('Applicant Updated', 'GIP status and submitted documents have been saved.')
      closeEditApplicantDialog()

      // Background re-sync (priority ranking, server defaults) without showing a loading state
      fetchApplicantsData(true, true).catch(() => {})
      return true
    } catch (err: any) {
      console.error('[gipStore] Failed to update applicant review:', err)
      toastAlert.error('Update Failed', err.message || 'Could not update GIP applicant.')
      // A partial save (GIP row updated, applicant row not) still changed data — resync the table
      fetchApplicantsData(true, true).catch(() => {})
      return false
    } finally {
      isSavingApplicantReview.value = false
    }
  }

  const openBatchUploadModal = () => {
    isBatchUploadModalOpen.value = true
  }

  const closeBatchUploadModal = () => {
    isBatchUploadModalOpen.value = false
  }

  const createSingleApplicant = async (payload: any) => {
    isSubmitting.value = true
    try {
      await gipService.createSingleApplicantWithGipApplication(payload)
      toastAlert.success('Applicant Registered', `${payload.firstName} ${payload.surname} has been added to GIP registry.`)
      isAddApplicantModalOpen.value = false
      await fetchApplicantsData()
    } catch (err: any) {
      toastAlert.error('Registration Failed', err.message || 'Could not register applicant.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const batchImportApplicants = async (applicantsList: any[]) => {
    isSubmitting.value = true
    try {
      const result = await gipService.batchCreateGipApplicants(applicantsList)
      if (result.successCount > 0) {
        toastAlert.success(
          'Batch Import Completed',
          `Successfully registered ${result.successCount} of ${result.total} GIP applicants.`
        )
      }
      if (result.errors.length > 0) {
        toastAlert.info(
          'Some Records Skipped',
          `${result.errors.length} records had errors and were not imported.`
        )
      }
      isBatchUploadModalOpen.value = false
      await fetchApplicantsData()
      return result
    } catch (err: any) {
      toastAlert.error('Batch Import Failed', err.message || 'Failed to import applicants.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  /** Every applicant matching the registry filters (not just this page), as CSV */
  const exportApplicantsCsv = async () => {
    try {
      const query = currentApplicantQuery()
      const all = query ? await fetchEveryPage((page) => gipService.fetchApplicantPage({ ...query, ...page })) : []
      exportGipApplicantsCsv(all, applicantStatusTab.value)
      toastAlert.success('Export Successful', 'GIP Applicants list exported as CSV.')
    } catch {
      toastAlert.error('Export Failed', 'Failed to export GIP Applicants list.')
    }
  }

  const removeGipApplicant = async (applicationId: string) => {
    isSubmitting.value = true
    try {
      await gipService.deleteGipApplicant(applicationId)
      toastAlert.success('Applicant Removed', 'The applicant has been removed from the GIP registry.')
      await fetchApplicantsData(true)
    } catch (err: any) {
      toastAlert.error('Removal Failed', err.message || 'Could not remove applicant.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const bulkRemoveGipApplicants = async (applicationIds: string[]) => {
    if (applicationIds.length === 0) return { successCount: 0, failedCount: 0 }
    isSubmitting.value = true
    try {
      const result = await gipService.bulkDeleteGipApplicants(applicationIds)
      if (result.successCount > 0) {
        toastAlert.success(
          'Bulk Removal Completed',
          `Successfully removed ${result.successCount} applicant${result.successCount > 1 ? 's' : ''} from GIP registry.` +
            (result.failedCount > 0 ? ` (${result.failedCount} failed)` : '')
        )
      } else {
        toastAlert.error('Bulk Removal Failed', result.errors[0] || 'Could not remove selected applicants.')
      }
      await fetchApplicantsData(true)
      return result
    } catch (err: any) {
      toastAlert.error('Bulk Removal Error', err.message || 'Could not complete bulk removal.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const removeGipIntern = async (internId: string) => {
    isSubmitting.value = true
    try {
      await gipService.deleteGipIntern(internId)
      forgetInterns([internId])
      toastAlert.success('Intern Removed', 'The intern deployment has been removed.')
      await fetchDetailsData(true)
    } catch (err: any) {
      toastAlert.error('Removal Failed', err.message || 'Could not remove intern.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const bulkRemoveGipInterns = async (internIds: string[]) => {
    if (internIds.length === 0) return { successCount: 0, failedCount: 0 }
    isSubmitting.value = true
    try {
      const result = await gipService.bulkDeleteGipInterns(internIds)
      forgetInterns(internIds)
      if (result.successCount > 0) {
        toastAlert.success(
          'Bulk Removal Completed',
          `Successfully removed ${result.successCount} intern record${result.successCount > 1 ? 's' : ''}.` +
            (result.failedCount > 0 ? ` (${result.failedCount} failed)` : '')
        )
      } else {
        toastAlert.error('Bulk Removal Failed', result.errors[0] || 'Could not remove selected interns.')
      }
      await fetchDetailsData(true)
      return result
    } catch (err: any) {
      toastAlert.error('Bulk Removal Error', err.message || 'Could not complete bulk removal.')
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  // ─── Appointment Renewal Actions ───
  const renewInternAppointment = async (payload: GipRenewAppointmentPayload) => {
    isSubmittingRenewal.value = true
    try {
      await gipService.renewAppointment(payload)
      toastAlert.success(
        'Appointment Renewed',
        `Intern appointment renewed to Term #${payload.nextTermNumber}.`,
      )
      await Promise.all([fetchDetailsData(true), loadInterns([payload.gipId])])
    } catch (err: any) {
      toastAlert.error('Renewal Failed', err.message || 'Could not renew appointment.')
      throw err
    } finally {
      isSubmittingRenewal.value = false
    }
  }

  const concludeInternAppointment = async (payload: GipConcludeAppointmentPayload) => {
    isSubmittingRenewal.value = true
    try {
      await gipService.concludeAppointment(payload)
      toastAlert.success(
        'Appointment Concluded',
        `Internship status set to ${payload.action}.`,
      )
      await Promise.all([fetchDetailsData(true), loadInterns([payload.gipId])])
    } catch (err: any) {
      toastAlert.error('Action Failed', err.message || 'Could not update appointment status.')
      throw err
    } finally {
      isSubmittingRenewal.value = false
    }
  }

  return {
    // State
    pgasYearlyData,
    doleYearlyData,
    applicantsYearlyData,
    pgasLpiiData,
    doleLpiiData,
    interns,
    internTotal,
    internPoolTotal,
    findIntern,
    loadInterns,
    openInternById,
    fetchPendingDecisions,
    applicants,
    applicantTotal,
    applicantPoolTotal,
    priorityTotal,
    prioritySummary,
    loadApplicantsByIds,
    fetchApplicantPickerPage,
    fetchDeployedApplicationIds,
    applicantStatusData,
    applicantOverallLpiiData,
    applicantMaleLpiiData,
    applicantFemaleLpiiData,
    isLoading,
    isSubmitting,
    errorMessage,
    selectedApplicant,
    isUpdatingIntern,
    isAddInternModalOpen,
    isApplicantDetailsModalOpen,
    isAddApplicantModalOpen,
    isBatchUploadModalOpen,
    applicantToEdit,
    isEditApplicantDialogOpen,
    isSavingApplicantReview,
    applicantToEditDocuments,
    isLoadingApplicantDocuments,
    isSubmittingRenewal,
    priorityApplicants,
    isPriorityModalOpen,
    isPriorityLoading,
    searchQuery,
    selectedProgram,
    selectedLpiiFilter,
    selectedYearFilter,
    selectedGenderFilter,
    selectedStatusFilter,
    selectedAppointmentFilter,
    currentPage,
    pageSize,

    // Applicant Filter State
    applicantSearchQuery,
    applicantStatusTab,
    applicantLpiiFilter,
    applicantMonthFilter,
    applicantYearFilter,
    applicantGenderFilter,
    applicantStatusFilter,
    applicantCurrentPage,
    applicantPageSize,

    // Computed
    availableYears,
    applicantAvailableYears,
    totalPgasYearly,
    totalDoleYearly,
    totalApplicantsYearly,
    overallMaleInterns,
    overallFemaleInterns,
    overallLpiiData,
    totalOverallLpii,
    totalPgasLpii,
    totalDoleLpii,
    totalApplicantStatus,
    totalOverallApplicantLpii,
    totalMaleApplicantLpii,
    totalFemaleApplicantLpii,
    filteredApplicants,
    totalPages,
    visiblePages,
    totalApplicantPages,
    visibleApplicantPages,
    paginatedApplicants,
    expiringAppointmentsCount,
    expiredAppointmentsCount,
    pendingDecisionCount,

    // Actions
    fetchDashboardData,
    refreshDashboardData,
    fetchDetailsData,
    refreshDetailsData,
    fetchApplicantsData,
    refreshApplicantsData,
    createGipApplication,
    createGipDeployment,
    createSingleApplicant,
    batchImportApplicants,
    setSelectedProgram,
    resetFilters,
    resetApplicantFilters,
    updateGipIntern,
    openAddInternModal,
    closeAddInternModal,
    pendingAppointmentRecordIds,
    deployInternFromApplicant,
    bulkDeployInternsFromApplicants,
    openApplicantDetails,
    closeApplicantDetails,
    openAddApplicantModal,
    closeAddApplicantModal,
    openBatchUploadModal,
    closeBatchUploadModal,
    removeGipApplicant,
    bulkRemoveGipApplicants,
    removeGipIntern,
    bulkRemoveGipInterns,
    exportCsv,
    exportApplicantsCsv,
    fetchPriorityApplicants,
    openPriorityModal,
    closePriorityModal,
    exportPriorityCsv,
    renewInternAppointment,
    concludeInternAppointment,
    openEditApplicantDialog,
    closeEditApplicantDialog,
    updateApplicantReview,
  }
})
