import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { apiKeyService } from '@/services/admin/apiKeyService'
import { toSafeErrorMessage } from '@/helpers/common/safeErrorMessage'
import type { ApiCodeLanguage, ApiResource } from '@/types/admin/apiKeys'

/** The API's tables (system.api_resource_catalog), loaded once and shared by the docs and key pages. */
export const useApiCatalogStore = defineStore('apiCatalog', () => {
  const toastAlert = useToastAlert()

  const resources = ref<ApiResource[]>([])
  const isLoading = ref(false)
  const isLoaded = ref(false)
  /** The docs' code samples follow the language picked last, on every page */
  const codeLanguage = ref<ApiCodeLanguage>('curl')
  let pending: Promise<void> | null = null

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
        toastAlert.error('API catalog unavailable', toSafeErrorMessage(error instanceof Error ? error.message : ''))
      })
      .finally(() => {
        isLoading.value = false
        pending = null
      })
    return pending
  }

  function find(schema: string, table: string): ApiResource | null {
    return resources.value.find((resource) => resource.schema_name === schema && resource.table_name === table) ?? null
  }

  return { resources, isLoading, isLoaded, codeLanguage, fetchCatalog, find }
})
