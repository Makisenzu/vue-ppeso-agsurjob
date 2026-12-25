import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useStatusRemarks } from '@/composables/common/useStatusRemarks'
import { getAccountCards } from '@/helpers/admin/accountDetailsHelper'
import { getStatusBadgeClass } from '@/helpers/admin/systemDirectoryHelper'
import { getAccountName } from '@/helpers/admin/userAccountsHelper'
import { useSystemDirectoryStore } from '@/stores/admin/systemDirectoryStore'
import type { DetailsRow } from '@/types/admin/details'

const documentStatusOptions = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'pending', label: 'Pending review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

const joinList = (value: unknown) => (Array.isArray(value) ? value.join(', ') : null)

/** Admin › Directory › one applicant or company, with its submitted files */
export function useDirectoryDetails() {
  const route = useRoute()
  const store = useSystemDirectoryStore()
  const { selectedRecord: record, selectedDocument, isEditDocStatusOpen, isSubmitting } = storeToRefs(store)

  const isLoading = ref(true)
  watch(
    () => String(route.params.id ?? ''),
    async (id) => {
      if (!id) return
      isLoading.value = true
      await store.loadRecordById(id)
      if (id === route.params.id) isLoading.value = false
    },
    { immediate: true }
  )
  onUnmounted(store.closeEditDocumentStatus)

  const name = computed(() =>
    record.value ? record.value.companyDetails?.company_name || getAccountName(record.value) || 'No name' : ''
  )
  const initials = computed(() => (record.value?.firstname?.[0] ?? '') + (record.value?.lastname?.[0] ?? '') || '?')

  const categoryCard = computed<{ title: string; rows: DetailsRow[] } | null>(() => {
    const company = record.value?.companyDetails
    const applicant = record.value?.applicantDetails
    if (company) {
      const verification = company.verification_status || 'unverified'
      return {
        title: 'Company',
        rows: [
          { label: 'Company name', value: company.company_name },
          { label: 'Verification', value: verification, badgeClass: getStatusBadgeClass(verification) },
          { label: 'Industry', value: company.industry },
          { label: 'Business type', value: company.business_type },
          { label: 'Registration no.', value: company.registration_number },
          { label: 'Employees', value: company.employee_count },
          { label: 'Contact number', value: company.company_contact },
          { label: 'Email', value: company.company_email },
          { label: 'Website', value: company.website, href: company.website ?? undefined, wide: true },
          { label: 'Address', value: company.company_address, wide: true },
        ],
      }
    }
    if (applicant) {
      return {
        title: 'Applicant',
        rows: [
          { label: 'Civil status', value: applicant.civil_status },
          { label: 'Employment status', value: applicant.employment_status },
          { label: 'Employment type', value: applicant.employment_type },
          { label: 'Preferred occupations', value: joinList(applicant.preferred_occupations) },
          { label: 'Preferred locations', value: joinList(applicant.preferred_local_locations), wide: true },
        ],
      }
    }
    return null
  })

  const cards = computed(() => {
    if (!record.value) return []
    const accountCards = getAccountCards(record.value)
    return categoryCard.value ? [categoryCard.value, ...accountCards] : accountCards
  })

  async function saveStatus(status: string, remarks: string | null) {
    if (record.value) await store.updateAccountStatus(record.value.id, status, remarks)
  }

  // ─── One document's status (sheet) ───
  const documentStatus = ref('submitted')
  const { remarks, remarksError, isRemarksRequired, remarksToSave, validateRemarks, resetRemarks } = useStatusRemarks(documentStatus)
  watch(selectedDocument, (document) => {
    if (!document) return
    documentStatus.value = document.status || 'submitted'
    resetRemarks()
  })

  function setDocumentSheetOpen(open: boolean) {
    if (!open) store.closeEditDocumentStatus()
  }

  async function saveDocumentStatus() {
    if (!record.value || !selectedDocument.value || !validateRemarks()) return
    try {
      await store.updateDocumentStatus(
        record.value.id,
        selectedDocument.value.id,
        documentStatus.value,
        record.value.category === 'applicant',
        remarksToSave.value
      )
    } catch {
      // The store already showed the error
    }
  }

  return {
    record,
    isLoading,
    isSubmitting,
    name,
    initials,
    cards,
    saveStatus,
    documentStatusOptions,
    selectedDocument,
    isDocumentSheetOpen: isEditDocStatusOpen,
    setDocumentSheetOpen,
    documentStatus,
    remarks,
    remarksError,
    isRemarksRequired,
    saveDocumentStatus,
    editDocument: store.openEditDocumentStatus,
    viewFile: store.viewSubmittedFile,
    downloadFile: store.downloadSubmittedFile,
  }
}
