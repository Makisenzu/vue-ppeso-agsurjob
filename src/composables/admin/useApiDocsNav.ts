import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'
import { useApiDocsDownload } from '@/composables/admin/useApiDocsDownload'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { apiKeyService } from '@/services/admin/apiKeyService'
import { getApiKeyStatus } from '@/helpers/admin/apiKeyHelper'
import { toSafeErrorMessage } from '@/helpers/common/safeErrorMessage'
import type { ApiKeyRow } from '@/types/admin/apiKeys'

/** Guide sections of the docs home; each is an anchor on that page */
export const API_GUIDE_SECTIONS = [
  { id: 'introduction', title: 'Introduction' },
  { id: 'authentication', title: 'Authentication' },
  { id: 'requests', title: 'Requests' },
  { id: 'listing', title: 'Filters and paging' },
  { id: 'errors', title: 'Errors' },
  { id: 'privacy', title: 'Personal data' },
  { id: 'resources', title: 'Resources' },
] as const

/** The docs' side navigation: the key the docs are written for, guide sections, then the tables grouped by schema. */
export function useApiDocsNav() {
  const route = useRoute()
  const toastAlert = useToastAlert()
  const catalogStore = useApiCatalogStore()
  const { scopedResources, isLoading, scopeKeyId, isScopeLoading } = storeToRefs(catalogStore)
  const { isDownloading, downloadDocs } = useApiDocsDownload()
  const search = ref('')

  // Keys are issued by hand to partner systems, so the list stays small
  const keys = ref<ApiKeyRow[]>([])
  const keyOptions = computed(() =>
    keys.value.filter((key) => getApiKeyStatus(key) === 'Active').map((key) => ({ value: key.id, label: key.name }))
  )

  const groups = computed(() => {
    const text = search.value.trim().toLowerCase()
    const bySchema = new Map<string, { table: string; to: object; isActive: boolean }[]>()
    for (const { resource } of scopedResources.value) {
      if (text && !`${resource.schema_name}.${resource.table_name}`.includes(text)) continue
      const list = bySchema.get(resource.schema_name) ?? []
      list.push({
        table: resource.table_name,
        to: { name: 'admin-api-docs-resource', params: { schema: resource.schema_name, table: resource.table_name } },
        isActive: route.params.schema === resource.schema_name && route.params.table === resource.table_name,
      })
      bySchema.set(resource.schema_name, list)
    }
    return [...bySchema].map(([schema, tables]) => ({ schema, tables }))
  })

  const guideSections = API_GUIDE_SECTIONS.map((section) => ({
    ...section,
    to: { name: 'admin-api-docs', hash: `#${section.id}` },
  }))

  function setScope(value: unknown) {
    void catalogStore.setScope(String(value ?? ''))
  }

  async function fetchKeys() {
    try {
      keys.value = await apiKeyService.fetchKeys()
    } catch (error) {
      toastAlert.error('API keys unavailable', toSafeErrorMessage(error instanceof Error ? error.message : ''))
    }
  }

  onMounted(() => {
    void catalogStore.fetchCatalog()
    void fetchKeys()
  })

  return {
    search,
    groups,
    guideSections,
    isLoading: computed(() => isLoading.value || isScopeLoading.value),
    keyOptions,
    scopeKeyId,
    setScope,
    isDownloading,
    downloadScopedDocs: () => downloadDocs(scopeKeyId.value),
  }
}
