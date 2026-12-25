import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useMunicipalityData } from '@/composables/admin/useMunicipalityData'

/** Admin › Geographic Data › one municipality's barangays */
export function useMunicipalityPage() {
  const route = useRoute()
  const { municipality, barangayRows, isLoading, loadData } = useMunicipalityData(decodeURIComponent(String(route.params.id ?? '')))
  type BarangayRow = (typeof barangayRows.value)[number]

  onMounted(() => void loadData())

  return {
    municipality,
    barangayRows,
    isLoading,
    getCard: (row: BarangayRow) => ({ title: row.name, subtitle: `${row.lpiiTag} · ${row.users} users` }),
    refresh: () => loadData(undefined, { forceRefresh: true }),
  }
}
