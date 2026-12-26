import { ref } from 'vue'
import { defineStore } from 'pinia'
import { registeredCompanyService } from '@/services/peso/provincialPeso/registeredCompanyService'
import type { CompanyReviewStatus } from '@/types/employer/companyRequirement'
import type { CompanyDirectoryRow, CompanyDirectorySort, CompanyTown } from '@/types/peso/provincialPeso/registeredCompany'

export const COMPANY_PAGE_SIZE = 10

/** The Companies list; kept so coming back from a company's page lands on the same search, filter and page */
export const useRegisteredCompanyStore = defineStore('pesoRegisteredCompany', () => {
  // ─── State ───
  const search = ref('')
  const municipality = ref('ALL')
  const status = ref<CompanyReviewStatus | 'ALL'>('ALL')
  const sort = ref<CompanyDirectorySort>('newest')
  const page = ref(1)
  const companies = ref<CompanyDirectoryRow[]>([])
  const total = ref(0)
  const towns = ref<CompanyTown[]>([])
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)
  let request = 0

  // ─── Actions ───
  async function loadCompanies(): Promise<void> {
    const current = ++request
    isLoading.value = true
    errorMessage.value = null
    try {
      const result = await registeredCompanyService.fetchDirectoryPage({
        search: search.value,
        municipality: municipality.value,
        status: status.value,
        sort: sort.value,
        page: page.value,
        pageSize: COMPANY_PAGE_SIZE,
      })
      // A newer search or page is already loading
      if (current !== request) return
      companies.value = result.rows
      total.value = result.total
    } catch (error: unknown) {
      if (current === request) errorMessage.value = error instanceof Error ? error.message : 'Failed to load the companies.'
    } finally {
      if (current === request) isLoading.value = false
    }
  }

  async function loadTowns(): Promise<void> {
    try {
      towns.value = await registeredCompanyService.fetchTowns()
    } catch {
      // The filter keeps "All Municipalities"; the list itself reports its own error
    }
  }

  /** Reflects a review in the list without reloading it */
  function setVerificationStatus(companyId: string, value: CompanyReviewStatus): void {
    companies.value = companies.value.map((row) => (row.company_id === companyId ? { ...row, status: value } : row))
  }

  return {
    // State
    search,
    municipality,
    status,
    sort,
    page,
    companies,
    total,
    towns,
    isLoading,
    errorMessage,
    // Actions
    loadCompanies,
    loadTowns,
    setVerificationStatus,
  }
})
