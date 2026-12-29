import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useRouter } from 'vue-router'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { accountMatchService } from '@/services/peso/provincialPeso/accountMatchService'
import { useApplicantEntryStore } from '@/stores/peso/provincialPeso/applicantEntryStore'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import type { AccountMatch } from '@/types/peso/provincialPeso/accountMatch'

/**
 * On a jobseeker's record: someone an office registered who also signed up online has two records. Provincial PESO
 * checks their ID, then connects the account to the office's record.
 */
export function useAccountMatch(applicantId: MaybeRefOrGetter<string | null | undefined>) {
  const router = useRouter()
  const toastAlert = useToastAlert()
  const store = useApplicantEntryStore()
  const { isProvincial } = usePesoScope()

  const matches = ref<AccountMatch[]>([])
  let loadId = 0
  async function load() {
    const id = toValue(applicantId)
    const current = ++loadId
    matches.value = []
    if (!id || !isProvincial.value) return
    try {
      const found = await accountMatchService.fetchMatches(id)
      if (current === loadId) matches.value = found
    } catch (error: unknown) {
      // Extra information on the page: keep the page usable
      console.error('[useAccountMatch] load failed:', error)
    }
  }
  watch(() => toValue(applicantId), load, { immediate: true })

  const notices = computed(() =>
    matches.value.map((match) => {
      const isOnlineRecord = match.online_id === toValue(applicantId)
      return {
        match,
        title: isOnlineRecord ? `This applicant is already registered by ${match.registered_by}` : 'This applicant also signed up online',
        name: match.other_name,
        birthdate: formatDisplayDate(match.date_of_birth),
        otherRecord: {
          name: 'provincial-peso-entry-details',
          params: { id: isOnlineRecord ? match.record_id : match.online_id },
        },
      }
    }),
  )

  // ─── Connect ───
  const connecting = ref<AccountMatch | null>(null)
  const isConnecting = ref(false)
  const connectError = ref('')
  const isConnectOpen = computed({
    get: () => connecting.value !== null,
    set: (open: boolean) => {
      if (!open && !isConnecting.value) connecting.value = null
    },
  })

  function openConnect(match: AccountMatch) {
    connectError.value = ''
    connecting.value = match
  }

  async function confirmConnect() {
    const match = connecting.value
    if (!match || isConnecting.value) return
    isConnecting.value = true
    connectError.value = ''
    try {
      await accountMatchService.connect(match)
      toastAlert.success('Account connected', `The ${match.registered_by} record now has the online account.`)
      connecting.value = null
      // The online record is gone: show the one that stays
      await store.loadApplicantById(match.record_id)
      await router.replace({ name: 'provincial-peso-entry-details', params: { id: match.record_id } })
      await load()
    } catch (error: unknown) {
      connectError.value = error instanceof Error ? error.message : 'Failed to connect the account.'
    } finally {
      isConnecting.value = false
    }
  }

  return { notices, connecting, isConnectOpen, isConnecting, connectError, openConnect, confirmConnect }
}
