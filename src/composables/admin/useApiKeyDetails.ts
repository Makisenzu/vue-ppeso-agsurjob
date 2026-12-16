import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { useApiDocsDownload } from '@/composables/admin/useApiDocsDownload'
import { apiKeyService } from '@/services/admin/apiKeyService'
import { toSafeErrorMessage } from '@/helpers/common/safeErrorMessage'
import { formatDisplayDate, formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'
import {
  getApiKeyStatus,
  getApiKeyStatusBadgeClass,
  getApiMethodBadgeClass,
  getHttpStatusClass,
  permissionKey,
  toPermissionList,
} from '@/helpers/admin/apiKeyHelper'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'
import type { ApiKeyRow, ApiRequestLog } from '@/types/admin/apiKeys'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : '')

/** Admin → API → one key: its permissions, its recent calls, and revoking it. */
export function useApiKeyDetails() {
  const route = useRoute()
  const toastAlert = useToastAlert()
  const keyId = computed(() => String(route.params.id ?? ''))
  const { isDownloading, downloadDocs } = useApiDocsDownload()

  const key = ref<ApiKeyRow | null>(null)
  const catalogStore = useApiCatalogStore()
  const { resources: catalog } = storeToRefs(catalogStore)
  const logs = ref<ApiRequestLog[]>([])
  const savedPermissions = ref<string[]>([])
  const permissions = ref<string[]>([])
  const isLoading = ref(false)
  const isSaving = ref(false)
  const notFound = ref(false)

  const details = computed(() => {
    if (!key.value) return null
    const status = getApiKeyStatus(key.value)
    return {
      ...key.value,
      status,
      badgeClass: getApiKeyStatusBadgeClass(status),
      maskedKey: `agsur_${key.value.key_prefix}_••••`,
      createdOn: formatDisplayDate(key.value.created_at),
      expiresOn: formatDisplayDate(key.value.expires_at, 'Never'),
      lastUsed: formatDisplayDateTime(key.value.last_used_at, 'Never'),
      revokedOn: formatDisplayDateTime(key.value.revoked_at),
      isEditable: status === 'Active',
    }
  })

  const isDirty = computed(() => {
    if (permissions.value.length !== savedPermissions.value.length) return true
    const saved = new Set(savedPermissions.value)
    return permissions.value.some((value) => !saved.has(value))
  })

  const logRows = computed(() =>
    logs.value.map((log) => ({
      ...log,
      // The OpenAPI spec is logged with no schema and the table 'openapi.json'
      endpoint: log.schema_name
        ? `/${log.schema_name}/${log.table_name}${log.record_id ? `/${log.record_id}` : ''}`
        : log.table_name
          ? `/${log.table_name}`
          : '—',
      methodClass: getApiMethodBadgeClass(log.method),
      statusClass: getHttpStatusClass(log.status),
      calledAt: formatDisplayDateTime(log.created_at),
    }))
  )

  async function load() {
    isLoading.value = true
    notFound.value = false
    try {
      const [result, , requestLogs] = await Promise.all([
        apiKeyService.fetchKey(keyId.value),
        catalogStore.fetchCatalog(),
        apiKeyService.fetchRequestLogs(keyId.value),
      ])
      if (!result) {
        notFound.value = true
        return
      }
      key.value = result.key
      logs.value = requestLogs
      savedPermissions.value = result.permissions.map((p) => permissionKey(p.schema, p.table, p.method))
      permissions.value = [...savedPermissions.value]
    } catch (error) {
      toastAlert.error('API key unavailable', toSafeErrorMessage(messageOf(error)))
    } finally {
      isLoading.value = false
    }
  }

  function setPermissions(value: string[]) {
    permissions.value = value
  }

  function resetPermissions() {
    permissions.value = [...savedPermissions.value]
  }

  async function savePermissions() {
    isSaving.value = true
    try {
      await apiKeyService.setPermissions(keyId.value, toPermissionList(permissions.value))
      savedPermissions.value = [...permissions.value]
      if (key.value) key.value = { ...key.value, permission_count: permissions.value.length }
      toastAlert.success('Permissions saved', 'The key can call the new endpoints right away.')
    } catch (error) {
      toastAlert.error('Permissions not saved', toSafeErrorMessage(messageOf(error)))
    } finally {
      isSaving.value = false
    }
  }

  async function revoke() {
    isSaving.value = true
    try {
      await apiKeyService.revokeKey(keyId.value)
      toastAlert.success('API key revoked', 'Calls with this key are refused from now on.')
      await load()
    } catch (error) {
      toastAlert.error('API key not revoked', toSafeErrorMessage(messageOf(error)))
    } finally {
      isSaving.value = false
    }
  }

  onMounted(() => {
    void load()
  })

  return {
    details,
    catalog,
    logRows,
    permissions,
    isLoading,
    isSaving,
    notFound,
    isDirty,
    setPermissions,
    resetPermissions,
    savePermissions,
    revoke,
    isDownloading,
    downloadDocs,
  }
}
