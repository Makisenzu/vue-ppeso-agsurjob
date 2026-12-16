import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'
import { API_BASE_URL, endpointsFor } from '@/helpers/admin/apiKeyHelper'
import {
  API_CODE_LANGUAGES,
  API_LIST_PARAMETERS,
  API_LIST_RESPONSE_EXAMPLE,
  API_SCHEMA_DESCRIPTIONS,
  API_STATUS_CODES,
  errorExample,
  exampleResource,
  listExample,
  quickStartExamples,
} from '@/helpers/admin/apiDocsHelper'
import { useCopyText } from '@/composables/admin/useCopyText'
import type { ApiMethod } from '@/types/admin/apiKeys'

const ROUTES: { method: ApiMethod; path: string; summary: string }[] = [
  { method: 'GET', path: '/{schema}/{table}', summary: 'List rows' },
  { method: 'GET', path: '/{schema}/{table}/{id}', summary: 'Get one row' },
  { method: 'POST', path: '/{schema}/{table}', summary: 'Create rows' },
  { method: 'PATCH', path: '/{schema}/{table}/{id}', summary: 'Update one row' },
  { method: 'DELETE', path: '/{schema}/{table}/{id}', summary: 'Delete one row' },
]

/** The docs home: the guide, and an index of the resources in scope (all, or one key's). */
export function useApiDocsOverview() {
  const catalogStore = useApiCatalogStore()
  const { scopedResources, isLoading, isScopeLoading, codeLanguage } = storeToRefs(catalogStore)
  const { isCopied: isBaseUrlCopied, copy } = useCopyText()

  const example = computed(() => exampleResource(scopedResources.value))
  const quickStart = computed(() => quickStartExamples(example.value))

  // Only the kinds of call the scope includes
  const routes = computed(() => {
    const methods = new Set(scopedResources.value.flatMap((item) => item.methods))
    return ROUTES.filter((route) => methods.has(route.method))
  })

  const resourceGroups = computed(() => {
    const bySchema = new Map<string, { table: string; hasPersonalData: boolean; readOnly: boolean; to: object }[]>()
    for (const { resource } of scopedResources.value) {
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
    tables: scopedResources.value.length,
    endpoints: scopedResources.value.reduce((sum, item) => sum + endpointsFor(item.resource, item.methods).length, 0),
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
    listExample: computed(() => listExample(example.value)),
    listResponseExample: API_LIST_RESPONSE_EXAMPLE,
    errorExample: computed(() => errorExample(example.value)),
    statusCodes: API_STATUS_CODES,
    resourceGroups,
    totals,
    isLoading: computed(() => isLoading.value || isScopeLoading.value),
  }
}
