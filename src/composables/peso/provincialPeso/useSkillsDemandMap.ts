import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useSkillsDemandMapStore } from '@/stores/peso/provincialPeso/skillsDemandMapStore'
import { useSkillsDemandStore } from '@/stores/peso/provincialPeso/skillsDemandStore'
import { matchesGeographicLabel, normalizeText } from '@/helpers/peso/provincialPeso/skillRepositoryHelper'
import { DEMAND_MAP_TONES, demandMapCoordinates, demandMapTone } from '@/composables/peso/provincialPeso/useSkillsDemandMapbox'
import type { SkillsDemandMapRow } from '@/types/peso/provincialPeso/skillsTraining'

const SUPPLY_OPTIONS = [
  { value: 'UNEMPLOYED', label: 'Unemployed Jobseekers' },
  { value: 'ALL', label: 'All Jobseekers' },
]

/**
 * Skills Demand → Map: each municipality's demand and gap, and which municipalities have jobseekers to spare
 * for another's gap. The list beside the map picks a municipality; the map opens its details.
 */
export function useSkillsDemandMap() {
  const router = useRouter()
  const store = useSkillsDemandMapStore()
  const { rows, filters, selected, isLoading, loadError } = storeToRefs(store)
  const { summary } = storeToRefs(useSkillsDemandStore())

  onMounted(() => {
    if (!rows.value.length) void store.loadAll()
  })
  watch(
    () => [filters.value.category, filters.value.supply],
    () => void store.loadAll(),
  )

  const categoryOptions = computed(() => [
    { value: 'ALL', label: 'All Categories' },
    ...summary.value.categories.map((category) => ({ value: category, label: category })),
  ])

  const search = ref('')
  const visibleRows = computed(() => {
    const query = normalizeText(search.value)
    return query ? rows.value.filter((row) => normalizeText(row.place).includes(query)) : rows.value
  })

  const stats = computed(() => {
    const all = rows.value
    return [
      { label: 'Slots needing a skill', value: all.reduce((sum, row) => sum + row.demand, 0) },
      { label: 'Short where needed', value: all.reduce((sum, row) => sum + row.gap, 0) },
      { label: 'Municipalities with a gap', value: all.filter((row) => row.gap > 0).length },
      { label: 'Municipalities that can supply', value: all.filter((row) => row.can_supply > 0).length },
    ]
  })

  const isSelected = (row: SkillsDemandMapRow) => !!selected.value && matchesGeographicLabel(selected.value, row.place)
  /** Outside Agusan del Sur (an employer elsewhere): listed, but has no marker */
  const isOffMap = (row: SkillsDemandMapRow) => !demandMapCoordinates(row.place)

  function selectPlace(place: string) {
    selected.value = selected.value && matchesGeographicLabel(selected.value, place) ? '' : place
  }
  const setSelected = (place: string) => {
    selected.value = place
  }

  const viewSkill = (skillId: number) =>
    void router.push({ name: 'provincial-peso-skills-demand-skill', params: { skillId: String(skillId) } })

  return {
    rows,
    visibleRows,
    filters,
    search,
    selected,
    isLoading,
    loadError,
    reload: store.loadAll,
    categoryOptions,
    supplyOptions: SUPPLY_OPTIONS,
    stats,
    toneSwatch: (row: SkillsDemandMapRow) => DEMAND_MAP_TONES.find((t) => t.key === demandMapTone(row))?.swatchClass,
    isSelected,
    isOffMap,
    selectPlace,
    setSelected,
    viewSkill,
  }
}
