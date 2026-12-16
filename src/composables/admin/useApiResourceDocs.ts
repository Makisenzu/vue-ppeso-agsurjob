import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'
import { getApiMethodBadgeClass } from '@/helpers/admin/apiKeyHelper'
import { API_CODE_LANGUAGES, API_SCHEMA_DESCRIPTIONS, endpointDocsFor, fieldDocsFor } from '@/helpers/admin/apiDocsHelper'

/** One table's reference page: its fields and its endpoints (all, or the ones the scoped key may call), with examples. */
export function useApiResourceDocs() {
  const route = useRoute()
  const catalogStore = useApiCatalogStore()
  const { isLoading, isLoaded, isScopeLoading, scopeKeyId, codeLanguage } = storeToRefs(catalogStore)

  const scoped = computed(() => catalogStore.findScoped(String(route.params.schema ?? ''), String(route.params.table ?? '')))
  const resource = computed(() => scoped.value?.resource ?? null)
  const notFound = computed(() => isLoaded.value && !isScopeLoading.value && !resource.value)
  /** The table exists, but the key the docs are scoped to has no access to it */
  const notShared = computed(
    () => notFound.value && !!scopeKeyId.value && !!catalogStore.find(String(route.params.schema ?? ''), String(route.params.table ?? ''))
  )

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

  const fields = computed(() => (resource.value ? fieldDocsFor(resource.value) : []))

  const endpoints = computed(() =>
    scoped.value
      ? endpointDocsFor(scoped.value.resource, scoped.value.methods).map((endpoint) => ({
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
    isLoading: computed(() => isLoading.value || isScopeLoading.value),
    notFound,
    notShared,
  }
}
