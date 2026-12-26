import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { ColumnFiltersState, PaginationState, SortingState } from '@tanstack/vue-table'
import { registeredCompanyService } from '@/services/peso/provincialPeso/registeredCompanyService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import type { RegisteredCompanyListItem } from '@/types/peso/provincialPeso/registeredCompany'

export const useRegisteredCompanyStore = defineStore('pesoRegisteredCompany', () => {
  const toastAlert = useToastAlert()

  // ─── State ───
  const companies = ref<RegisteredCompanyListItem[]>([])
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)
  // Kept here so coming back from a company's review page lands on the same search, filter and page
  const sorting = ref<SortingState>([{ id: 'created_at', desc: true }])
  const columnFilters = ref<ColumnFiltersState>([])
  const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 10 })

  // ─── Actions ───
  async function fetchCompanies(): Promise<void> {
    isLoading.value = true
    errorMessage.value = null
    try {
      companies.value = await registeredCompanyService.fetchCompanies()
    } catch (error: any) {
      errorMessage.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      isLoading.value = false
    }
  }

  /** Reflects a review in the list without reloading it */
  function setVerificationStatus(companyId: string, status: RegisteredCompanyListItem['verification_status']): void {
    companies.value = companies.value.map((company) =>
      company.id === companyId ? { ...company, verification_status: status } : company,
    )
  }

  return {
    // State
    companies,
    isLoading,
    errorMessage,
    sorting,
    columnFilters,
    pagination,
    // Actions
    fetchCompanies,
    setVerificationStatus,
  }
})
