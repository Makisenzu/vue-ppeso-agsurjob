import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'
import { API_BASE_URL, endpointsFor } from '@/helpers/admin/apiKeyHelper'
import {
  API_CODE_LANGUAGES,
  API_ERROR_EXAMPLE,
  API_LIST_PARAMETERS,
  API_LIST_RESPONSE_EXAMPLE,
  API_SCHEMA_DESCRIPTIONS,
  API_STATUS_CODES,
  quickStartExamples,
} from '@/helpers/admin/apiDocsHelper'
import { useCopyText } from '@/composables/admin/useCopyText'

/** The docs home: the guide, and an index of every resource. */
export function useApiDocsOverview() {
  const catalogStore = useApiCatalogStore()
  const { resources, isLoading, codeLanguage } = storeToRefs(catalogStore)
  const { isCopied: isBaseUrlCopied, copy } = useCopyText()

  const quickStart = quickStartExamples()

  const routes = [
    { method: 'GET', path: '/{schema}/{table}', summary: 'List rows' },
    { method: 'GET', path: '/{schema}/{table}/{id}', summary: 'Get one row' },
    { method: 'POST', path: '/{schema}/{table}', summary: 'Create rows' },
    { method: 'PATCH', path: '/{schema}/{table}/{id}', summary: 'Update one row' },
    { method: 'DELETE', path: '/{schema}/{table}/{id}', summary: 'Delete one row' },
  ]

  const resourceGroups = computed(() => {
    const bySchema = new Map<string, { table: string; hasPersonalData: boolean; readOnly: boolean; to: object }[]>()
    for (const resource of resources.value) {
      const list = bySchema.get(resource.schema_name) ?? []
      list.push({
        table: resource.table_name,
        hasPersonalData: resource.has_personal_data,
        readOnly: resource.read_only,
        to: { name: 'admin-api-docs-resource', params: { schema: resource.schema_name, table: resource.table_name } },
      })
      bySchema.set(resource.schema_name, list)
    }
    return [...bySchema].map(([schema, tables]) => ({
      schema,
      description: API_SCHEMA_DESCRIPTIONS[schema] ?? '',
      tables,
    }))
  })

  const totals = computed(() => ({
    tables: resources.value.length,
    endpoints: resources.value.reduce((sum, resource) => sum + endpointsFor(resource).length, 0),
  }))

  function setCodeLanguage(value: string) {
    codeLanguage.value = value as typeof codeLanguage.value
  }

  onMounted(() => {
    void catalogStore.fetchCatalog()
  })

  return {
    baseUrl: API_BASE_URL,
    isBaseUrlCopied,
    copyBaseUrl: () => copy(API_BASE_URL),
    codeLanguages: API_CODE_LANGUAGES,
    codeLanguage,
    setCodeLanguage,
    quickStart,
    routes,
    listParameters: API_LIST_PARAMETERS,
    listResponseExample: API_LIST_RESPONSE_EXAMPLE,
    errorExample: API_ERROR_EXAMPLE,
    statusCodes: API_STATUS_CODES,
    resourceGroups,
    totals,
    isLoading,
  }
}
