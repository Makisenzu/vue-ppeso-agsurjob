import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { watchDebounced } from '@vueuse/core'
import { Check, Eye, Undo2, X } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { pesoEndorsementService } from '@/services/peso/pesoEndorsementService'
import {
  ENDORSEMENT_KIND_OPTIONS,
  ENDORSEMENT_NOTES_MAX,
  ENDORSEMENT_STATUS_OPTIONS,
  endorsementPurpose,
  endorsementStatusLabel,
} from '@/helpers/peso/pesoEndorsementHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import type { EndorsementReview, PesoEndorsementFilters, PesoEndorsementRow } from '@/types/peso/pesoEndorsement'

/**
 * The Endorsements page for both PESOs: Municipal PESO follows what it sent and withdraws pending ones;
 * Provincial PESO works the queue (accept, or return with remarks).
 */
export function usePesoEndorsements() {
  const router = useRouter()
  const toastAlert = useToastAlert()
  const { isMunicipal, municipality, pesoRoute } = usePesoScope()

  const rows = ref<PesoEndorsementRow[]>([])
  const isLoading = ref(false)
  const loadError = ref('')

  const filters = reactive<PesoEndorsementFilters>({
    // Provincial PESO opens on its to-do list
    status: isMunicipal.value ? 'ALL' : 'pending',
    kind: 'ALL',
    municipality: 'ALL',
    search: '',
  })

  async function load() {
    isLoading.value = true
    loadError.value = ''
    try {
      rows.value = await pesoEndorsementService.fetchEndorsements(filters)
    } catch (error: unknown) {
      loadError.value = error instanceof Error ? error.message : 'Failed to load the endorsements.'
    } finally {
      isLoading.value = false
    }
  }

  watch(() => [filters.status, filters.kind, filters.municipality], load)
  watchDebounced(() => filters.search, load, { debounce: 350 })
  onMounted(load)

  const hasFilters = computed(
    () => filters.kind !== 'ALL' || filters.municipality !== 'ALL' || filters.search.trim() !== '' || filters.status !== (isMunicipal.value ? 'ALL' : 'pending'),
  )
  function clearFilters() {
    filters.status = isMunicipal.value ? 'ALL' : 'pending'
    filters.kind = 'ALL'
    filters.municipality = 'ALL'
    filters.search = ''
  }

  // Towns seen in the list (Provincial PESO's town filter); the picked one stays even when filtered out
  const knownTowns = ref<string[]>([])
  watch(rows, (list) => {
    const towns = new Set([...knownTowns.value, ...list.map((row) => row.municipality)])
    knownTowns.value = [...towns].filter(Boolean).sort((a, b) => a.localeCompare(b))
  })
  const municipalityOptions = computed(() => [
    { value: 'ALL', label: 'All Municipalities' },
    ...knownTowns.value.map((town) => ({ value: town, label: town })),
  ])

  const pendingCount = computed(() => rows.value.filter((row) => row.status === 'pending').length)

  // ─── Provincial PESO: review ───
  const reviewing = ref<PesoEndorsementRow | null>(null)
  const review = reactive<EndorsementReview>({ status: 'accepted', remarks: '' })
  const reviewError = ref('')
  const isReviewing = ref(false)
  const isReviewOpen = computed({
    get: () => reviewing.value !== null,
    set: (open: boolean) => {
      if (!open && !isReviewing.value) reviewing.value = null
    },
  })

  function openReview(row: PesoEndorsementRow, status: EndorsementReview['status']) {
    reviewing.value = row
    review.status = status
    review.remarks = ''
    reviewError.value = ''
  }

  async function submitReview() {
    if (!reviewing.value) return
    if (review.status === 'returned' && !review.remarks.trim()) {
      reviewError.value = 'Say why it is returned so the Municipal PESO can fix it.'
      return
    }
    if (review.remarks.length > ENDORSEMENT_NOTES_MAX) {
      reviewError.value = `Keep the remarks under ${ENDORSEMENT_NOTES_MAX} characters.`
      return
    }
    isReviewing.value = true
    try {
      await pesoEndorsementService.review(reviewing.value.id, review)
      toastAlert.success(
        review.status === 'accepted' ? 'Endorsement accepted' : 'Endorsement returned',
        `${reviewing.value.municipality} PESO has been notified.`,
      )
      reviewing.value = null
      await load()
    } catch (error: unknown) {
      reviewError.value = error instanceof Error ? error.message : 'Failed to save the review.'
    } finally {
      isReviewing.value = false
    }
  }

  // ─── Municipal PESO: withdraw ───
  const withdrawing = ref<PesoEndorsementRow | null>(null)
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
      await pesoEndorsementService.withdraw(withdrawing.value.id)
      toastAlert.success('Endorsement withdrawn', withdrawing.value.subject_name)
      withdrawing.value = null
      await load()
    } catch (error: unknown) {
      toastAlert.error('Couldn’t withdraw', error instanceof Error ? error.message : 'Please try again.')
    } finally {
      isWithdrawing.value = false
    }
  }

  /** The jobseeker's NSRP record (companies have no page of their own yet) */
  function viewSubject(row: PesoEndorsementRow) {
    if (row.kind !== 'applicant' || !row.applicant_id) return
    void router.push({ name: pesoRoute('provincial-peso-entry-details'), params: { id: row.applicant_id } })
  }

  const canReview = (row: PesoEndorsementRow) => !isMunicipal.value && row.status === 'pending'
  const canWithdraw = (row: PesoEndorsementRow) => isMunicipal.value && row.status === 'pending'

  // ─── Mobile cards (DESIGN.md 13.2) ───
  const getCard = (row: PesoEndorsementRow): SwipeCard => ({
    title: row.subject_name,
    subtitle: [
      endorsementPurpose(row.kind, row.program),
      isMunicipal.value ? null : row.municipality,
      endorsementStatusLabel(row.status),
      formatDisplayDate(row.created_at),
    ]
      .filter(Boolean)
      .join(' · '),
  })

  const getSwipeActions = (row: PesoEndorsementRow): SwipeAction[] => [
    ...(canWithdraw(row) ? [{ id: 'withdraw', label: 'Withdraw', icon: Undo2, dismiss: false, onSelect: () => (withdrawing.value = row) }] : []),
    ...(canReview(row)
      ? [
          { id: 'return', label: 'Return', icon: X, dismiss: false, onSelect: () => openReview(row, 'returned') },
          { id: 'accept', label: 'Accept', icon: Check, dismiss: false, onSelect: () => openReview(row, 'accepted') },
        ]
      : []),
    ...(row.kind === 'applicant' && row.applicant_id
      ? [{ id: 'view', label: 'Record', icon: Eye, dismiss: false, onSelect: () => viewSubject(row) }]
      : []),
  ]

  const subtitle = computed(() =>
    isMunicipal.value
      ? `Jobseekers and companies ${municipality.value || 'your municipality'} PESO endorsed to Provincial PESO.`
      : 'Jobseekers and companies endorsed by the Municipal PESOs, waiting for your review.',
  )

  return {
    isMunicipal,
    subtitle,
    rows,
    isLoading,
    loadError,
    load,
    filters,
    hasFilters,
    clearFilters,
    statusOptions: ENDORSEMENT_STATUS_OPTIONS,
    kindOptions: ENDORSEMENT_KIND_OPTIONS,
    municipalityOptions,
    pendingCount,
    reviewing,
    review,
    reviewError,
    isReviewing,
    isReviewOpen,
    openReview,
    submitReview,
    remarksMax: ENDORSEMENT_NOTES_MAX,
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
