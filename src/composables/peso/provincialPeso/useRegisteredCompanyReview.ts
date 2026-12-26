import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useRegisteredCompanyReviewStore } from '@/stores/peso/provincialPeso/registeredCompanyReviewStore'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'
import { useAuthStore } from '@/stores/common/auth'
import { mediaService } from '@/services/common/mediaService'
import { usePrivateDocuments } from '@/composables/common/usePrivateDocuments'
import {
  buildCompanyRequirementItems,
  formatFileSize,
  getCompanyStatusBadge,
  getCompanyStatusLabel,
  summarizeRequiredDocuments,
  toReviewStatus,
} from '@/helpers/common/companyRequirementHelper'
import {
  buildCompanyContactRows,
  buildCompanyDetailRows,
  getNameInitials,
} from '@/helpers/employer/companyProfileHelpers'
import {
  formatRegisteredDate,
  getCompanyDisplayName,
  getCompanyEstablishment,
  getRegisteredCompanyRoutes,
} from '@/helpers/peso/provincialPeso/registeredCompanyHelper'
import { COMPANY_REVIEW_STATUS_OPTIONS, type CompanyReviewStatus } from '@/types/employer/companyRequirement'

const REMARKS_REQUIRED = 'Give the reason for rejecting.'

/** A status being edited on the page; saved together with Save changes */
interface ReviewDraft {
  status: CompanyReviewStatus
  remarks: string
  error: string | null
}

const toStatus = (value: string | number | null): CompanyReviewStatus =>
  toReviewStatus(value == null ? null : String(value)) ?? 'pending'

/**
 * Review page of one registered company, from the route's companyId: its profile and submitted documents.
 * The company status and each document's status are drafts; Save changes sends only what changed.
 */
export function useRegisteredCompanyReview() {
  const route = useRoute()
  const authStore = useAuthStore()
  const store = useRegisteredCompanyReviewStore()
  const { company, templates, submissions, isLoading, isSaving, errorMessage } = storeToRefs(store)
  const { openDocument } = usePrivateDocuments()

  const listRoute = computed(() => ({ name: getRegisteredCompanyRoutes(authStore.userRole).list }))

  /** Print / download page of the company's NSRP Form 2 (Provincial PESO only) */
  const form2Route = computed(() => {
    const generate = getRegisteredCompanyRoutes(authStore.userRole).form2?.generate
    return generate && company.value && establishment.value
      ? { name: generate, query: { employers: establishment.value.id, company: company.value.id } }
      : null
  })

  const load = () => {
    const id = String(route.params.companyId ?? '')
    if (id) void store.loadCompany(id)
  }
  watch(() => route.params.companyId, load, { immediate: true })

  // ─── Company profile ───
  const establishment = computed(() => (company.value ? getCompanyEstablishment(company.value) : null))
  const companyName = computed(() => (company.value ? getCompanyDisplayName(company.value) : ''))
  const logoUrl = computed(() => (company.value?.logo_path ? mediaService.getPublicUrl(company.value.logo_path) : null))
  const profileSections = computed(() => [
    { title: 'Company Details', rows: buildCompanyDetailRows(company.value, establishment.value) },
    { title: 'Contact & Address', rows: buildCompanyContactRows(company.value, establishment.value) },
  ])
  /** The saved company status (header pill) */
  const companyStatusBadge = computed(() => getCompanyStatusBadge(company.value?.verification_status))

  const items = computed(() =>
    company.value ? buildCompanyRequirementItems(templates.value, submissions.value) : [],
  )
  const summary = computed(() => summarizeRequiredDocuments(items.value))

  // ─── Drafts ───
  const companyDraft = ref<ReviewDraft>({ status: 'pending', remarks: '', error: null })
  /** Keyed by employer_requirements.id; only submitted documents can be reviewed */
  const documentDrafts = ref<Record<number, ReviewDraft>>({})

  function resetDrafts() {
    companyDraft.value = {
      status: toStatus(company.value?.verification_status ?? null),
      remarks: company.value?.verification_remarks ?? '',
      error: null,
    }
    documentDrafts.value = Object.fromEntries(
      submissions.value.map((row) => [
        row.id,
        { status: toStatus(row.status), remarks: row.status_remarks ?? '', error: null },
      ]),
    )
  }

  // A newly opened company, or its documents arriving, starts the drafts from what is saved
  watch([() => company.value?.id, submissions, () => company.value?.verification_status, () => company.value?.verification_remarks], resetDrafts, { immediate: true })

  const isDraftChanged = (draft: ReviewDraft, status: CompanyReviewStatus, remarks: string | null) =>
    draft.status !== status || (draft.status === 'rejected' && draft.remarks.trim() !== (remarks ?? ''))

  const changedDocuments = computed(() =>
    submissions.value.filter((row) => {
      const draft = documentDrafts.value[row.id]
      return draft && isDraftChanged(draft, toStatus(row.status), row.status_remarks)
    }),
  )
  const isCompanyChanged = computed(() =>
    isDraftChanged(companyDraft.value, toStatus(company.value?.verification_status ?? null), company.value?.verification_remarks ?? null),
  )
  const hasChanges = computed(() => isCompanyChanged.value || changedDocuments.value.length > 0)

  function setCompanyStatus(value: string | number) {
    companyDraft.value = { ...companyDraft.value, status: toStatus(value), error: null }
  }

  function setDocumentStatus(requirementId: number, value: string | number) {
    const draft = documentDrafts.value[requirementId]
    if (draft) documentDrafts.value[requirementId] = { ...draft, status: toStatus(value), error: null }
  }

  /** Rejected needs a reason; marks the drafts that miss one */
  function validate(): boolean {
    let isValid = true
    const check = (draft: ReviewDraft) => {
      draft.error = draft.status === 'rejected' && !draft.remarks.trim() ? REMARKS_REQUIRED : null
      if (draft.error) isValid = false
    }
    if (isCompanyChanged.value) check(companyDraft.value)
    changedDocuments.value.forEach((row) => check(documentDrafts.value[row.id]))
    return isValid
  }

  async function saveReview() {
    if (!hasChanges.value || !validate()) return
    const remarksOf = (draft: ReviewDraft) => (draft.status === 'rejected' ? draft.remarks.trim() : null)
    await store.saveReview({
      documents: changedDocuments.value.map((row) => {
        const draft = documentDrafts.value[row.id]
        return { requirementId: row.id, status: draft.status, remarks: remarksOf(draft) }
      }),
      company: isCompanyChanged.value
        ? { status: companyDraft.value.status, remarks: remarksOf(companyDraft.value) }
        : null,
    })
  }

  return {
    company,
    listRoute,
    form2Route,
    load,
    isLoading,
    isSaving,
    errorMessage,
    companyName,
    companyInitials: computed(() => getNameInitials(companyName.value)),
    logoUrl,
    registeredDate: computed(() => (company.value ? formatRegisteredDate(company.value.created_at) : '')),
    profileSections,
    companyStatusBadge,
    items,
    summary,
    openDocument,
    // Drafts
    companyDraft,
    documentDrafts,
    hasChanges,
    setCompanyStatus,
    setDocumentStatus,
    saveReview,
    /** Company wording: approved reads as Verified */
    companyStatusOptions: COMPANY_REVIEW_STATUS_OPTIONS.map((option) => ({
      ...option,
      label: getCompanyStatusLabel(option.value),
    })),
    documentStatusOptions: COMPANY_REVIEW_STATUS_OPTIONS,
    // Display helpers
    formatFileSize,
    /** This page shows every date in words, e.g. "December 10, 2026" */
    formatSubmittedDate: formatDisplayDateInWords,
  }
}
