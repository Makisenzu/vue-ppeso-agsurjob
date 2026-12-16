import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { apiKeyService } from '@/services/admin/apiKeyService'
import { toSafeErrorMessage } from '@/helpers/common/safeErrorMessage'
import { resourceKey, scopeCatalog } from '@/helpers/admin/apiKeyHelper'
import type { ApiCodeLanguage, ApiPermission, ApiResource, ApiScopedResource } from '@/types/admin/apiKeys'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : '')

/**
 * The API's tables (system.api_resource_catalog), loaded once and shared by the docs and key pages.
 * The docs can be scoped to one key: then they show only the tables and methods that key was granted.
 * Both lists are bounded: the catalog is the app's own tables, and keys are issued by hand to partner systems.
 */
export const useApiCatalogStore = defineStore('apiCatalog', () => {
  const toastAlert = useToastAlert()

  const resources = ref<ApiResource[]>([])
  const isLoading = ref(false)
  const isLoaded = ref(false)
  /** The docs' code samples follow the language picked last, on every page */
  const codeLanguage = ref<ApiCodeLanguage>('curl')
  let pending: Promise<void> | null = null

  /** '' = the full reference; otherwise the id of the key the docs are written for */
  const scopeKeyId = ref('')
  const scopePermissions = ref<ApiPermission[] | null>(null)
  const isScopeLoading = ref(false)
  let scopeRequest = 0

  const scopedResources = computed<ApiScopedResource[]>(() => scopeCatalog(resources.value, scopePermissions.value))

  function fetchCatalog(force = false): Promise<void> {
    if (isLoaded.value && !force) return Promise.resolve()
    if (pending) return pending
    isLoading.value = true
    pending = apiKeyService
      .fetchCatalog()
      .then((rows) => {
        resources.value = rows
        isLoaded.value = true
      })
      .catch((error) => {
        toastAlert.error('API catalog unavailable', toSafeErrorMessage(messageOf(error)))
      })
      .finally(() => {
        isLoading.value = false
        pending = null
      })
    return pending
  }

  /** Scope the docs to one key's grants, or pass '' for the full reference */
  async function setScope(keyId: string): Promise<void> {
    const request = ++scopeRequest
    scopeKeyId.value = keyId
    if (!keyId) {
      scopePermissions.value = null
      return
    }
    isScopeLoading.value = true
    try {
      const result = await apiKeyService.fetchKey(keyId)
      if (request !== scopeRequest) return
      scopePermissions.value = result?.permissions ?? []
    } catch (error) {
      if (request !== scopeRequest) return
      scopeKeyId.value = ''
      scopePermissions.value = null
      toastAlert.error('Key unavailable', toSafeErrorMessage(messageOf(error)))
    } finally {
      if (request === scopeRequest) isScopeLoading.value = false
    }
  }

  function find(schema: string, table: string): ApiResource | null {
    return resources.value.find((resource) => resource.schema_name === schema && resource.table_name === table) ?? null
  }

  /** A table as the current scope shows it, or null when the scoped key has no access to it */
  function findScoped(schema: string, table: string): ApiScopedResource | null {
    const key = resourceKey(schema, table)
    return scopedResources.value.find((item) => resourceKey(item.resource.schema_name, item.resource.table_name) === key) ?? null
  }

  return {
    resources,
    isLoading,
    isLoaded,
    codeLanguage,
    scopeKeyId,
    isScopeLoading,
    scopedResources,
    fetchCatalog,
    setScope,
    find,
    findScoped,
  }
})
