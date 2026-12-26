import { ref } from 'vue'
import { defineStore } from 'pinia'
import { nsrpForm2Service } from '@/services/peso/nsrpForm2Service'
import type { NsrpForm2Employer } from '@/types/peso/nsrpForm2'

export const NSRP_FORM2_PAGE_SIZE = 10

/** The employer list of the NSRP Form 2 page; kept so coming back from the preview lands on the same place */
export const useNsrpForm2Store = defineStore('nsrpForm2', () => {
  const search = ref('')
  const municipality = ref('ALL')
  const page = ref(1)
  const employers = ref<NsrpForm2Employer[]>([])
  const total = ref(0)
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)
  /** Ids ticked for one PDF, across pages and searches, in the order they were ticked */
  const selectedIds = ref<string[]>([])
  let request = 0

  async function loadEmployers(): Promise<void> {
    const current = ++request
    isLoading.value = true
    errorMessage.value = null
    try {
      const result = await nsrpForm2Service.fetchEmployers({
        search: search.value,
        municipality: municipality.value,
        page: page.value,
        pageSize: NSRP_FORM2_PAGE_SIZE,
      })
      // A newer search or page is already loading
      if (current !== request) return
      employers.value = result.rows
      total.value = result.total
    } catch (error: unknown) {
      if (current === request) errorMessage.value = error instanceof Error ? error.message : 'Failed to load the employers.'
    } finally {
      if (current === request) isLoading.value = false
    }
  }

  return { search, municipality, page, employers, total, isLoading, errorMessage, selectedIds, loadEmployers }
})
