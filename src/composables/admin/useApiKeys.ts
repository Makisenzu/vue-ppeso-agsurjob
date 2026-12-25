import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toSwipeActions } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { apiKeyService } from '@/services/admin/apiKeyService'
import { toSafeErrorMessage } from '@/helpers/common/safeErrorMessage'
import { formatDisplayDate, formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'
import { getApiKeyStatus, getApiKeyStatusBadgeClass } from '@/helpers/admin/apiKeyHelper'
import type { ApiKeyRow } from '@/types/admin/apiKeys'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : '')

/** Admin → API → API Keys: every key for the public-api Edge Function (migration 151). */
export function useApiKeys() {
  const router = useRouter()
  const toastAlert = useToastAlert()

  const keys = ref<ApiKeyRow[]>([])
  const isLoading = ref(false)

  const keyRows = computed(() =>
    keys.value.map((key) => {
      const status = getApiKeyStatus(key)
      return {
        ...key,
        status,
        badgeClass: getApiKeyStatusBadgeClass(status),
        maskedKey: `agsur_${key.key_prefix}_••••`,
        createdOn: formatDisplayDate(key.created_at),
        expiresOn: formatDisplayDate(key.expires_at, 'Never'),
        lastUsed: formatDisplayDateTime(key.last_used_at, 'Never'),
      }
    })
  )

  async function fetchKeys() {
    isLoading.value = true
    try {
      keys.value = await apiKeyService.fetchKeys()
    } catch (error) {
      toastAlert.error('API keys unavailable', toSafeErrorMessage(messageOf(error)))
    } finally {
      isLoading.value = false
    }
  }

  type KeyRow = (typeof keyRows.value)[number]
  const getCard = (row: KeyRow) => ({ title: row.name, subtitle: `${row.status} · Last used: ${row.lastUsed}` })
  const getSwipeActions = (row: KeyRow) =>
    toSwipeActions({ onView: () => router.push({ name: 'admin-api-key', params: { id: row.id } }), viewLabel: 'Manage' })

  onMounted(() => {
    void fetchKeys()
  })

  return { keyRows, isLoading, getCard, getSwipeActions }
}
