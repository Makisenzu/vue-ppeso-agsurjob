import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDebounceFn } from '@vueuse/core'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'
import { SUBMISSION_STATUS_BADGE, SUBMISSION_STATUS_LABELS } from '@/helpers/peso/registrationLinkHelper'
import { companyLinkService } from '@/services/peso/companyLinkService'
import type { CompanyLinkFormListItem } from '@/types/peso/companyLink'
import type { RegistrationSubmissionStatus } from '@/types/peso/registrationLink'

const PAGE_SIZE = 20

const STATUS_OPTIONS: { value: RegistrationSubmissionStatus | 'all'; label: string }[] = [
  { value: 'pending', label: 'For Review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All Forms' },
]

/** Submitted Forms of companies: NSRP Form 2 sent through the office's company links, a page at a time (migration 184) */
export function useCompanyLinkForms() {
  const route = useRoute()
  const router = useRouter()
  const { pesoRoute } = usePesoScope()

  const rows = ref<CompanyLinkFormListItem[]>([])
  const total = ref(0)
  const page = ref(1)
  const isLoading = ref(false)
  const loadError = ref<string | null>(null)
  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

  const status = ref<RegistrationSubmissionStatus | 'all'>('pending')
  const linkId = ref<string>(typeof route.query.link === 'string' ? route.query.link : 'all')
  const search = ref('')

  // The office's links for the filter (an office keeps a handful; capped at 200)
  const linkOptions = ref<{ value: string; label: string }[]>([{ value: 'all', label: 'All Links' }])

  let requestSeq = 0

  async function loadPage(target = page.value) {
    const seq = ++requestSeq
    isLoading.value = true
    loadError.value = null
    try {
      const result = await companyLinkService.fetchFormsPage({
        page: target,
        pageSize: PAGE_SIZE,
        status: status.value,
        linkId: linkId.value === 'all' ? null : linkId.value,
        search: search.value,
      })
      if (seq !== requestSeq) return
      rows.value = result.rows
      total.value = result.total
      page.value = target
    } catch (error) {
      if (seq !== requestSeq) return
      loadError.value = error instanceof Error ? error.message : 'Could not load the submitted forms.'
    } finally {
      if (seq === requestSeq) isLoading.value = false
    }
  }

  const loadFirstPageDebounced = useDebounceFn(() => loadPage(1), 300)
  watch(search, () => loadFirstPageDebounced())
  watch([status, linkId], () => loadPage(1))

  function goToPage(target: number) {
    if (target >= 1 && target <= totalPages.value) loadPage(target)
  }

  function openForm(row: CompanyLinkFormListItem) {
    router.push({ name: pesoRoute('provincial-peso-registered-companies-links-form'), params: { submissionId: row.id } })
  }

  function backToLinks() {
    router.push({ name: pesoRoute('provincial-peso-registered-companies-links') })
  }

  onMounted(async () => {
    loadPage(1)
    try {
      const links = await companyLinkService.fetchLinkOptions()
      linkOptions.value = [{ value: 'all', label: 'All Links' }, ...links.map((l) => ({ value: l.id, label: l.label }))]
    } catch {
      // The filter keeps "All Links"; the list itself still loads
    }
  })

  return {
    rows,
    total,
    page,
    totalPages,
    isLoading,
    loadError,
    status,
    statusOptions: STATUS_OPTIONS,
    linkId,
    linkOptions,
    search,
    loadPage,
    goToPage,
    openForm,
    backToLinks,
    statusLabel: (value: RegistrationSubmissionStatus) => SUBMISSION_STATUS_LABELS[value],
    statusBadge: (value: RegistrationSubmissionStatus) => SUBMISSION_STATUS_BADGE[value],
    formatDateTime: (value: string) => formatDisplayDateTime(value, '—'),
  }
}
