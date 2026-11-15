import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useSkillsDemandMapStore } from '@/stores/peso/provincialPeso/skillsDemandMapStore'
import { useSkillsDemandStore } from '@/stores/peso/provincialPeso/skillsDemandStore'
import { matchesGeographicLabel, normalizeText } from '@/helpers/peso/provincialPeso/skillRepositoryHelper'
import { COURSE_LEVEL_LABEL } from '@/helpers/peso/provincialPeso/skillsTrainingHelper'
import { DEMAND_MAP_TONES, demandMapCoordinates, demandMapTone } from '@/composables/peso/provincialPeso/useSkillsDemandMapbox'
import type { SkillsDemandMapRow } from '@/types/peso/provincialPeso/skillsTraining'

const VIEW_OPTIONS = [
  { value: 'skills', label: 'By Skill' },
  { value: 'courses', label: 'By Course' },
]
const SUPPLY_OPTIONS = [
  { value: 'UNEMPLOYED', label: 'Unemployed Jobseekers' },
  { value: 'ALL', label: 'All Jobseekers' },
]
/** Same levels as the By Course tab's filter */
const LEVEL_OPTIONS = [
  { value: 'ALL', label: 'All Levels' },
  ...Object.entries(COURSE_LEVEL_LABEL).map(([value, label]) => ({ value, label })),
  { value: 'OTHER', label: 'Other (vacancies only)' },
]

/**
 * Skills Demand → Map: each municipality's demand and gap, by skill or by course, and which municipalities have
 * jobseekers to spare for another's gap. The list beside the map picks a municipality; the map opens its details.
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
    () => [filters.value.category, filters.value.level, filters.value.supply],
    () => void store.loadAll(),
  )
  // Skill rows and course rows don't mix: clear the old ones so no popup links to the wrong page
  watch(
    () => filters.value.view,
    () => {
      rows.value = []
      void store.loadAll()
    },
  )

  const isCourses = computed(() => filters.value.view === 'courses')
  /** "skill" / "course", for the labels that follow the view */
  const noun = computed(() => (isCourses.value ? 'course' : 'skill'))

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
      { label: `Slots needing a ${noun.value}`, value: all.reduce((sum, row) => sum + row.demand, 0) },
      { label: 'Short where needed', value: all.reduce((sum, row) => sum + row.gap, 0) },
      { label: 'Municipalities with a gap', value: all.filter((row) => row.gap > 0).length },
      { label: 'Municipalities that can supply', value: all.filter((row) => row.can_supply > 0).length },
    ]
  })

  /** The line under each municipality in the list */
  const rowSubtitle = (row: SkillsDemandMapRow) => {
    const short = `${row.items_with_gap.toLocaleString()} of ${row.items_in_demand.toLocaleString()} ${noun.value}s short`
    const held = isCourses.value ? ` · ${row.held_count.toLocaleString()} course${row.held_count === 1 ? '' : 's'} on record` : ''
    return `${short}${held}${isOffMap(row) ? ' · not on map' : ''}`
  }

  const isSelected = (row: SkillsDemandMapRow) => !!selected.value && matchesGeographicLabel(selected.value, row.place)
  /** Outside Agusan del Sur (an employer elsewhere): listed, but has no marker */
  const isOffMap = (row: SkillsDemandMapRow) => !demandMapCoordinates(row.place)

  function selectPlace(place: string) {
    selected.value = selected.value && matchesGeographicLabel(selected.value, place) ? '' : place
  }
  const setSelected = (place: string) => {
    selected.value = place
  }

  /** A skill or course in a popup opens its own page */
  function viewItem(key: string) {
    if (isCourses.value) void router.push({ name: 'provincial-peso-skills-demand-course', params: { courseKey: key } })
    else void router.push({ name: 'provincial-peso-skills-demand-skill', params: { skillId: key } })
  }

  return {
    rows,
    visibleRows,
    filters,
    search,
    selected,
    isLoading,
    loadError,
    reload: store.loadAll,
    isCourses,
    viewOptions: VIEW_OPTIONS,
    categoryOptions,
    levelOptions: LEVEL_OPTIONS,
    supplyOptions: SUPPLY_OPTIONS,
    stats,
    rowSubtitle,
    toneSwatch: (row: SkillsDemandMapRow) => DEMAND_MAP_TONES.find((t) => t.key === demandMapTone(row))?.swatchClass,
    isSelected,
    selectPlace,
    setSelected,
    viewItem,
  }
}
