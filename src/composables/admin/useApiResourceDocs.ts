import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'
import { getApiMethodBadgeClass } from '@/helpers/admin/apiKeyHelper'
import { API_CODE_LANGUAGES, API_SCHEMA_DESCRIPTIONS, displayType, endpointDocsFor, isRequiredOnInsert } from '@/helpers/admin/apiDocsHelper'

/** One table's reference page: its fields and every endpoint, with examples. */
export function useApiResourceDocs() {
  const route = useRoute()
  const catalogStore = useApiCatalogStore()
  const { isLoading, isLoaded, codeLanguage } = storeToRefs(catalogStore)

  const resource = computed(() => catalogStore.find(String(route.params.schema ?? ''), String(route.params.table ?? '')))
  const notFound = computed(() => isLoaded.value && !resource.value)

  const header = computed(() => {
    const value = resource.value
    if (!value) return null
    return {
      name: `${value.schema_name}.${value.table_name}`,
      schema: value.schema_name,
      description: value.description || API_SCHEMA_DESCRIPTIONS[value.schema_name] || '',
      primaryKey: value.primary_key,
      hasPersonalData: value.has_personal_data,
      readOnly: value.read_only,
    }
  })

  const fields = computed(() =>
    (resource.value?.column_details ?? []).map((column) => ({
      name: column.name,
      type: displayType(column),
      rawType: column.type,
      isPrimaryKey: column.name === resource.value?.primary_key,
      // On create: Required, Optional, or Auto (filled in by the system)
      usage: column.generated ? 'Auto' : isRequiredOnInsert(column) ? 'Required' : 'Optional',
      notes: [column.description, column.enum_values?.length ? `One of: ${column.enum_values.join(', ')}` : null]
        .filter(Boolean)
        .join(' · '),
    }))
  )

  const endpoints = computed(() =>
    resource.value
      ? endpointDocsFor(resource.value).map((endpoint) => ({
          ...endpoint,
          methodClass: getApiMethodBadgeClass(endpoint.method),
          // The x-api-key header is covered once in the guide, not on every endpoint
          parameters: endpoint.parameters.filter((parameter) => parameter.in !== 'header'),
        }))
      : []
  )

  function setCodeLanguage(value: string) {
    codeLanguage.value = value as typeof codeLanguage.value
  }

  onMounted(() => {
    void catalogStore.fetchCatalog()
  })

  return {
    header,
    fields,
    endpoints,
    codeLanguages: API_CODE_LANGUAGES,
    codeLanguage,
    setCodeLanguage,
    isLoading,
    notFound,
  }
}
