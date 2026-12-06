import { ref } from 'vue'
import { defineStore } from 'pinia'
import { wellnessService } from '@/services/peso/provincialPeso/wellnessService'
import { jobFairService } from '@/services/peso/provincialPeso/jobFairService'
import type { JobFairRegistryApplicant } from '@/types/peso/provincialPeso/jobFair'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { wellnessErrorMessage } from '@/helpers/peso/provincialPeso/wellnessHelper'
import type {
  WellnessBeneficiary,
  WellnessBeneficiaryFormValues,
  WellnessDemonstrator,
  WellnessDemonstratorFormValues,
  WellnessService,
  WellnessServiceFormValues,
} from '@/types/peso/provincialPeso/wellness'

/**
 * Free Wellness Services (migration 140): the services held and the demonstrators PESO keeps. Both lists are
 * small, so they are loaded whole and filtered in the browser.
 */
export const useWellnessStore = defineStore('pesoWellness', () => {
  const toastAlert = useToastAlert()

  // ─── Services ───
  const services = ref<WellnessService[]>([])
  const isLoadingServices = ref(false)
  const servicesError = ref<string | null>(null)

  async function loadServices(): Promise<void> {
    isLoadingServices.value = true
    servicesError.value = null
    try {
      services.value = await wellnessService.fetchServices()
    } catch (error) {
      servicesError.value = wellnessErrorMessage(error, 'Could not load the wellness services.')
    } finally {
      isLoadingServices.value = false
    }
  }

  // One service (its own page)
  const service = ref<WellnessService | null>(null)
  const isLoadingService = ref(false)
  const serviceError = ref<string | null>(null)
  let serviceRequest = 0

  async function loadService(id: string): Promise<void> {
    const current = ++serviceRequest
    if (service.value?.id !== id) service.value = null
    isLoadingService.value = true
    serviceError.value = null
    try {
      const found = await wellnessService.fetchService(id)
      if (current !== serviceRequest) return
      service.value = found
      if (!found) serviceError.value = 'This wellness service was not found. It may have been deleted.'
    } catch (error) {
      if (current === serviceRequest) serviceError.value = wellnessErrorMessage(error, 'Could not load the wellness service.')
    } finally {
      if (current === serviceRequest) isLoadingService.value = false
    }
  }

  const isSavingService = ref(false)

  async function saveService(id: string | null, values: WellnessServiceFormValues): Promise<string | null> {
    isSavingService.value = true
    try {
      const savedId = await wellnessService.saveService(id, values)
      toastAlert.success(id ? 'Wellness Service Updated' : 'Wellness Service Added', `"${values.title.trim()}" has been saved.`)
      await Promise.all([loadServices(), service.value?.id === savedId ? loadService(savedId) : Promise.resolve(), loadDemonstrators()])
      return savedId
    } catch (error) {
      toastAlert.error('Save Failed', wellnessErrorMessage(error, 'Could not save the wellness service.'))
      return null
    } finally {
      isSavingService.value = false
    }
  }

  const isDeletingServices = ref(false)

  async function deleteServices(ids: string[]): Promise<string[]> {
    isDeletingServices.value = true
    try {
      const removed = await wellnessService.removeServices(ids)
      if (removed.length) {
        const missed = ids.length - removed.length
        toastAlert.success(
          removed.length === 1 ? 'Wellness Service Deleted' : 'Wellness Services Deleted',
          `${removed.length} deleted.${missed > 0 ? ` ${missed} could not be deleted.` : ''}`,
        )
      } else {
        toastAlert.error('Delete Failed', 'The wellness services could not be deleted.')
      }
      services.value = services.value.filter((row) => !removed.includes(row.id))
      if (service.value && removed.includes(service.value.id)) service.value = null
      void loadDemonstrators()
      return removed
    } catch (error) {
      toastAlert.error('Delete Failed', wellnessErrorMessage(error, 'Could not delete the wellness services.'))
      return []
    } finally {
      isDeletingServices.value = false
    }
  }

  // ─── Who availed the open service ───
  const beneficiaries = ref<WellnessBeneficiary[]>([])
  const isLoadingBeneficiaries = ref(false)
  const beneficiariesError = ref<string | null>(null)
  let beneficiariesRequest = 0

  async function loadBeneficiaries(serviceId: string): Promise<void> {
    const current = ++beneficiariesRequest
    if (beneficiaries.value[0]?.service_id !== serviceId) beneficiaries.value = []
    isLoadingBeneficiaries.value = true
    beneficiariesError.value = null
    try {
      const rows = await wellnessService.fetchBeneficiaries(serviceId)
      if (current === beneficiariesRequest) beneficiaries.value = rows
    } catch (error) {
      if (current === beneficiariesRequest) beneficiariesError.value = wellnessErrorMessage(error, 'Could not load who availed the service.')
    } finally {
      if (current === beneficiariesRequest) isLoadingBeneficiaries.value = false
    }
  }

  /** The open service's count follows its list */
  function syncBeneficiaryCount(serviceId: string) {
    const count = beneficiaries.value.length
    if (service.value?.id === serviceId) service.value = { ...service.value, beneficiary_count: count }
    services.value = services.value.map((row) => (row.id === serviceId ? { ...row, beneficiary_count: count } : row))
  }

  const isSavingBeneficiary = ref(false)

  async function saveBeneficiary(serviceId: string, id: string | null, values: WellnessBeneficiaryFormValues): Promise<boolean> {
    isSavingBeneficiary.value = true
    try {
      await wellnessService.saveBeneficiary(serviceId, id, values)
      toastAlert.success(id ? 'Record Updated' : 'Record Added', `${values.firstName.trim()} ${values.lastName.trim()} has been saved.`)
      await loadBeneficiaries(serviceId)
      syncBeneficiaryCount(serviceId)
      return true
    } catch (error) {
      toastAlert.error('Save Failed', wellnessErrorMessage(error, 'Could not save the record.'))
      return false
    } finally {
      isSavingBeneficiary.value = false
    }
  }

  const isDeletingBeneficiary = ref(false)

  async function deleteBeneficiary(person: WellnessBeneficiary): Promise<boolean> {
    isDeletingBeneficiary.value = true
    try {
      await wellnessService.removeBeneficiary(person.id)
      toastAlert.success('Record Deleted', `${person.first_name} ${person.last_name} has been removed.`)
      beneficiaries.value = beneficiaries.value.filter((row) => row.id !== person.id)
      syncBeneficiaryCount(person.service_id)
      return true
    } catch (error) {
      toastAlert.error('Delete Failed', wellnessErrorMessage(error, 'Could not delete the record.'))
      return false
    } finally {
      isDeletingBeneficiary.value = false
    }
  }

  // ─── Demonstrators ───
  const demonstrators = ref<WellnessDemonstrator[]>([])
  const isLoadingDemonstrators = ref(false)
  const demonstratorsError = ref<string | null>(null)

  async function loadDemonstrators(): Promise<void> {
    isLoadingDemonstrators.value = true
    demonstratorsError.value = null
    try {
      demonstrators.value = await wellnessService.fetchDemonstrators()
    } catch (error) {
      demonstratorsError.value = wellnessErrorMessage(error, 'Could not load the demonstrators.')
    } finally {
      isLoadingDemonstrators.value = false
    }
  }

  const isSavingDemonstrator = ref(false)

  async function saveDemonstrator(id: string | null, values: WellnessDemonstratorFormValues): Promise<boolean> {
    isSavingDemonstrator.value = true
    try {
      await wellnessService.saveDemonstrator(id, values)
      toastAlert.success(id ? 'Demonstrator Updated' : 'Demonstrator Added', `${values.applicantName.trim() || 'The demonstrator'} has been saved.`)
      await loadDemonstrators()
      return true
    } catch (error) {
      toastAlert.error('Save Failed', wellnessErrorMessage(error, 'Could not save the demonstrator.'))
      return false
    } finally {
      isSavingDemonstrator.value = false
    }
  }

  async function setDemonstratorActive(demonstrator: WellnessDemonstrator, isActive: boolean): Promise<void> {
    try {
      await wellnessService.setDemonstratorActive(demonstrator.id, isActive)
      toastAlert.success('Demonstrator Updated', `${demonstrator.full_name} is now ${isActive ? 'active' : 'inactive'}.`)
      await loadDemonstrators()
    } catch (error) {
      toastAlert.error('Update Failed', wellnessErrorMessage(error, 'Could not update the demonstrator.'))
    }
  }

  /** Entry of Applicants search for the demonstrator picker (first name / surname words) */
  async function searchApplicants(term: string): Promise<JobFairRegistryApplicant[]> {
    try {
      return await jobFairService.searchRegistryApplicants(term)
    } catch (error) {
      toastAlert.error('Search Failed', wellnessErrorMessage(error, 'Could not search the Entry of Applicants.'))
      return []
    }
  }

  const isDeletingDemonstrator = ref(false)

  async function deleteDemonstrator(demonstrator: WellnessDemonstrator): Promise<boolean> {
    isDeletingDemonstrator.value = true
    try {
      await wellnessService.removeDemonstrator(demonstrator.id)
      toastAlert.success('Demonstrator Deleted', `${demonstrator.full_name} has been deleted.`)
      demonstrators.value = demonstrators.value.filter((row) => row.id !== demonstrator.id)
      return true
    } catch (error) {
      toastAlert.error('Delete Failed', wellnessErrorMessage(error, 'Could not delete the demonstrator.'))
      return false
    } finally {
      isDeletingDemonstrator.value = false
    }
  }

  return {
    services,
    isLoadingServices,
    servicesError,
    loadServices,
    service,
    isLoadingService,
    serviceError,
    loadService,
    isSavingService,
    saveService,
    isDeletingServices,
    deleteServices,
    beneficiaries,
    isLoadingBeneficiaries,
    beneficiariesError,
    loadBeneficiaries,
    isSavingBeneficiary,
    saveBeneficiary,
    isDeletingBeneficiary,
    deleteBeneficiary,
    demonstrators,
    isLoadingDemonstrators,
    demonstratorsError,
    loadDemonstrators,
    isSavingDemonstrator,
    saveDemonstrator,
    setDemonstratorActive,
    searchApplicants,
    isDeletingDemonstrator,
    deleteDemonstrator,
  }
})
