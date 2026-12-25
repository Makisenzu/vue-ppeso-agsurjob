import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGeographicMap } from '@/composables/admin/useGeographicMap'
import { toSwipeActions } from '@/helpers/peso/provincialPeso/jobFairTableHelper'

/** Admin › Geographic Data: the municipality table beside the map */
export function useGeographicSummary() {
  const router = useRouter()
  const { municipalityRows, isLoading, refreshRecords, selectedProvince, selectedMunicipality } = useGeographicMap()
  type MunicipalityRow = (typeof municipalityRows.value)[number]

  const viewMunicipality = (row: MunicipalityRow) =>
    router.push({ name: 'geographic-data-details', params: { id: encodeURIComponent(row.name) } })
  const getCard = (row: MunicipalityRow) => ({ title: row.name, subtitle: `${row.barangays} barangays · ${row.users} users` })
  const getSwipeActions = (row: MunicipalityRow) => toSwipeActions({ onView: () => viewMunicipality(row) })

  return {
    municipalityRows: computed(() => municipalityRows.value),
    isLoading,
    refreshRecords,
    selectedProvince,
    selectedMunicipality,
    viewMunicipality,
    getCard,
    getSwipeActions,
  }
}
