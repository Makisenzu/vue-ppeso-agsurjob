import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { watchDebounced } from '@vueuse/core'
import { Check, Eye, Undo2, X } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { pesoReferralService } from '@/services/peso/pesoReferralService'
import { applicantEntryService } from '@/services/peso/provincialPeso/applicantEntryService'
import { REFERRAL_NOTES_MAX, REFERRAL_STATUS_OPTIONS, listedProgram, referralStatusLabel } from '@/helpers/peso/pesoReferralHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import type { PesoReferralFilters, PesoReferralRow, ReferralReview, ReferralView } from '@/types/peso/pesoReferral'

const PAGE_SIZE = 10

/**
 * The Referrals page of both PESOs: accept or return the ones received, follow the ones sent and withdraw those
 * still waiting. Provincial PESO also reads the ones between two towns.
 */
export function usePesoReferrals() {
  const router = useRouter()
  const toastAlert = useToastAlert()
  const { isMunicipal, pesoRoute } = usePesoScope()

  const rows = ref<PesoReferralRow[]>([])
  const total = ref(0)
  const page = ref(1)
  const isLoading = ref(false)
  const loadError = ref('')
  const filters = reactive<PesoReferralFilters>({ view: 'received', status: 'ALL', search: '' })

  let loadId = 0
  async function load() {
    const current = ++loadId
    isLoading.value = true
    loadError.value = ''
    try {
      const result = await pesoReferralService.fetchPage(filters, page.value, PAGE_SIZE)
      if (current !== loadId) return
      // The last row of the last page was withdrawn
      if (result.rows.length === 0 && page.value > 1) {
        page.value -= 1
        return
      }
      rows.value = result.rows
      total.value = result.total
    } catch (error: unknown) {
      if (current === loadId) loadError.value = error instanceof Error ? error.message : 'Failed to load the referrals.'
    } finally {
      if (current === loadId) isLoading.value = false
    }
  }

  function reloadFromStart() {
    if (page.value === 1) void load()
    else page.value = 1
  }
  watch(page, load)
  watch(() => filters.status, reloadFromStart)
  watchDebounced(() => filters.search, reloadFromStart, { debounce: 300 })
  onMounted(load)

  const tabs = computed<{ view: ReferralView; label: string }[]>(() => [
    { view: 'received', label: 'Received' },
    { view: 'sent', label: 'Sent' },
    ...(isMunicipal.value ? [] : [{ view: 'towns' as const, label: 'Between towns' }]),
  ])
  function showTab(view: ReferralView) {
    if (filters.view === view) return
    filters.view = view
    rows.value = []
    total.value = 0
    reloadFromStart()
  }

  const emptyText = computed(() =>
    filters.status !== 'ALL' || filters.search.trim() ? 'No referrals match the filters.' : 'No referrals yet.',
  )
  /** The other office: who sent it, or who it went to. Between towns: both */
  const officeLabel = computed(() => ({ received: 'Referred by', sent: 'Referred to', towns: 'Offices' })[filters.view])
  const getOffice = (row: PesoReferralRow) =>
    ({ received: row.from_office, sent: row.to_office, towns: `${row.from_office} → ${row.to_office}` })[filters.view]

  // ─── Accept / return ───
  const reviewing = ref<PesoReferralRow | null>(null)
  const review = reactive<ReferralReview>({ status: 'accepted', remarks: '' })
  const reviewError = ref('')
  const isReviewing = ref(false)
  const isReviewOpen = computed({
    get: () => reviewing.value !== null,
    set: (open: boolean) => {
      if (!open && !isReviewing.value) reviewing.value = null
    },
  })

  function openReview(row: PesoReferralRow, status: ReferralReview['status']) {
    reviewing.value = row
    review.status = status
    review.remarks = ''
    reviewError.value = ''
  }

  /** Accepting a GIP, SPES or TUPAD referral puts the jobseeker on this office's list first; the database checks it */
  async function addToOwnProgram(row: PesoReferralRow) {
    const program = listedProgram(row.program)
    if (!program) return
    // The sender's own application moves here when the referral is accepted
    const offices = await pesoReferralService.fetchProgramOffices(row.applicant_id)
    if (offices.some((item) => item.program === program && item.office === row.from_office)) return
    const applicant = await applicantEntryService.fetchApplicantById(row.applicant_id)
    if (!applicant) throw new Error('The jobseeker’s record was not found.')
    await applicantEntryService.addToProgram(applicant, program)
  }

  async function submitReview() {
    const row = reviewing.value
    if (!row || isReviewing.value) return
    if (review.status === 'returned' && !review.remarks.trim()) {
      reviewError.value = 'Say why it is returned.'
      return
    }
    isReviewing.value = true
    reviewError.value = ''
    try {
      if (review.status === 'accepted') await addToOwnProgram(row)
      await pesoReferralService.review(row.id, review)
      toastAlert.success(
        review.status === 'accepted' ? 'Referral accepted' : 'Referral returned',
        review.status === 'accepted' && listedProgram(row.program)
          ? `${row.subject_name} is now in your ${listedProgram(row.program)} applicants.`
          : `${row.from_office} has been notified.`,
      )
      reviewing.value = null
      await load()
    } catch (error: unknown) {
      reviewError.value = error instanceof Error ? error.message : 'Failed to save the review.'
    } finally {
      isReviewing.value = false
    }
  }

  // ─── Withdraw ───
  const withdrawing = ref<PesoReferralRow | null>(null)
  const isWithdrawing = ref(false)
  const isWithdrawOpen = computed({
    get: () => withdrawing.value !== null,
    set: (open: boolean) => {
      if (!open && !isWithdrawing.value) withdrawing.value = null
    },
  })

  async function confirmWithdraw() {
    if (!withdrawing.value) return
    isWithdrawing.value = true
    try {
      await pesoReferralService.withdraw(withdrawing.value.id)
      toastAlert.success('Referral withdrawn', withdrawing.value.subject_name)
      withdrawing.value = null
      await load()
    } catch (error: unknown) {
      toastAlert.error('Couldn’t withdraw', error instanceof Error ? error.message : 'Please try again.')
    } finally {
      isWithdrawing.value = false
    }
  }

  function viewSubject(row: PesoReferralRow) {
    void router.push({ name: pesoRoute('provincial-peso-entry-details'), params: { id: row.applicant_id } })
  }

  const canReview = (row: PesoReferralRow) => filters.view === 'received' && row.status === 'pending'
  const canWithdraw = (row: PesoReferralRow) => filters.view === 'sent' && row.status === 'pending'

  // ─── Mobile cards (DESIGN.md 13.2) ───
  const getCard = (row: PesoReferralRow): SwipeCard => ({
    title: row.subject_name,
    subtitle: [row.program, referralStatusLabel(row.status), getOffice(row), formatDisplayDate(row.created_at)].join(' · '),
  })

  const getSwipeActions = (row: PesoReferralRow): SwipeAction[] => [
    ...(canWithdraw(row) ? [{ id: 'withdraw', label: 'Withdraw', icon: Undo2, dismiss: false, onSelect: () => (withdrawing.value = row) }] : []),
    ...(canReview(row)
      ? [
          { id: 'return', label: 'Return', icon: X, dismiss: false, onSelect: () => openReview(row, 'returned') },
          { id: 'accept', label: 'Accept', icon: Check, dismiss: false, onSelect: () => openReview(row, 'accepted') },
        ]
      : []),
    { id: 'view', label: 'Record', icon: Eye, dismiss: false, onSelect: () => viewSubject(row) },
  ]

  return {
    rows,
    total,
    page,
    pageSize: PAGE_SIZE,
    isLoading,
    loadError,
    load,
    filters,
    tabs,
    showTab,
    emptyText,
    officeLabel,
    getOffice,
    statusOptions: REFERRAL_STATUS_OPTIONS,
    reviewing,
    review,
    reviewError,
    isReviewing,
    isReviewOpen,
    openReview,
    submitReview,
    remarksMax: REFERRAL_NOTES_MAX,
    withdrawing,
    isWithdrawing,
    isWithdrawOpen,
    confirmWithdraw,
    canReview,
    canWithdraw,
    viewSubject,
    getCard,
    getSwipeActions,
  }
}
