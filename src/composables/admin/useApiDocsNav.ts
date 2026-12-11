import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'

/** Guide sections of the docs home; each is an anchor on that page */
export const API_GUIDE_SECTIONS = [
  { id: 'introduction', title: 'Introduction' },
  { id: 'authentication', title: 'Authentication' },
  { id: 'requests', title: 'Making requests' },
  { id: 'listing', title: 'Listing, filtering and paging' },
  { id: 'errors', title: 'Responses and errors' },
  { id: 'privacy', title: 'Personal data and logging' },
  { id: 'resources', title: 'Resources' },
] as const

/** The docs' side navigation: guide sections, then every table grouped by schema. */
export function useApiDocsNav() {
  const route = useRoute()
  const catalogStore = useApiCatalogStore()
  const { resources, isLoading } = storeToRefs(catalogStore)
  const search = ref('')

  const groups = computed(() => {
    const text = search.value.trim().toLowerCase()
    const bySchema = new Map<string, { table: string; to: object; isActive: boolean }[]>()
    for (const resource of resources.value) {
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

  onMounted(() => {
    void catalogStore.fetchCatalog()
  })

  return { search, groups, guideSections, isLoading }
}
