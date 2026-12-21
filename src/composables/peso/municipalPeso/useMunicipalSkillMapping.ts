import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Eye, MapPin } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { BarangaySkillRow, SkillCountEntry } from '@/types/peso/provincialPeso/skillRepository'
import { useSkillRepositoryStore } from '@/stores/peso/provincialPeso/skillRepositoryStore'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { toCountedFilterOptions } from '@/helpers/common/searchSelectHelper'
import { getLpiiBadgeProps, normalizeText } from '@/helpers/peso/provincialPeso/skillRepositoryHelper'

/** A barangay as the table shows it: labels and states worked out here, so the page only renders */
export interface BarangayTableRow extends BarangaySkillRow {
  terrainLabel: string
  terrainClass: string
  topSkill: SkillCountEntry | null
  /** "+3 more" beside the top skill; '' when there is no other skill */
  moreSkillsLabel: string
  isSelected: boolean
  /** View opens the barangay's applicants; nothing to open when it has none */
  canView: boolean
}

/**
 * Skill Mapping (Municipal PESO): the town's barangays on a map and in a table, with applicants, terrain
 * and top skills. One call (skill_repository_municipality, migrations 110 / 125) returns every barangay
 * of the town already counted in the database; a town has a few dozen barangays, so the list is bounded.
 */
export function useMunicipalSkillMapping() {
  const router = useRouter()
  const { municipality } = usePesoScope()
  const store = useSkillRepositoryStore()
  const { currentDetail, isDetailLoading, error } = storeToRefs(store)

  const searchQuery = ref('')
  const selectedSkill = ref('')
  const selectedBarangay = ref('')

  // The store's detail is shared with Skill Tagging pages; only use it when it is this town's
  const detail = computed(() =>
    currentDetail.value && normalizeText(currentDetail.value.municipality) === normalizeText(municipality.value)
      ? currentDetail.value
      : null
  )

  const stats = computed(() => {
    const d = detail.value
    if (!d) return null
    return {
      totalApplicants: d.totalApplicants,
      lowlandApplicants: d.lowlandApplicants,
      uplandApplicants: d.uplandApplicants,
      wetlandApplicants: d.wetlandApplicants,
      uniqueSkills: d.uniqueSkillsCount,
      barangaysNote: `${d.barangayRows.filter((row) => row.applicantsCount > 0).length} of ${d.barangayRows.length} barangays`,
    }
  })

  const skillFilterOptions = computed(() => toCountedFilterOptions(detail.value?.skillsBreakdown ?? [], 'All Skills'))

  const filteredBarangays = computed<BarangaySkillRow[]>(() => {
    const rows = detail.value?.barangayRows ?? []
    const q = normalizeText(searchQuery.value)
    const skill = normalizeText(selectedSkill.value)
    return rows.filter((row) => {
      if (skill && !row.allSkills.some((name) => normalizeText(name) === skill)) return false
      if (!q) return true
      return normalizeText(row.name).includes(q) || row.allSkills.some((name) => normalizeText(name).includes(q))
    })
  })

  const tableRows = computed<BarangayTableRow[]>(() =>
    filteredBarangays.value.map((row) => {
      const terrain = getLpiiBadgeProps(row.lpiiTag)
      return {
        ...row,
        terrainLabel: terrain.label,
        terrainClass: terrain.class,
        topSkill: row.topSkills[0] ?? null,
        moreSkillsLabel: row.allSkills.length > 1 ? `+${row.allSkills.length - 1} more` : '',
        isSelected: row.name === selectedBarangay.value,
        canView: row.applicantsCount > 0,
      }
    })
  )

  const barangayCountLabel = computed(() => `${filteredBarangays.value.length} Barangays`)

  /** The loading row shows only before the first rows arrive; a refresh keeps the table */
  const showLoadingRow = computed(() => isDetailLoading.value && filteredBarangays.value.length === 0)

  const visibleError = computed(() => (isDetailLoading.value ? '' : error.value ?? ''))

  const barangayKey = (row: BarangaySkillRow) => row.name

  const hasActiveFilters = computed(() => Boolean(searchQuery.value || selectedSkill.value || selectedBarangay.value))

  async function loadData() {
    if (!municipality.value) return
    await store.loadMunicipalityDetail(municipality.value)
  }

  onMounted(() => {
    if (!detail.value) void loadData()
  })

  function refresh() {
    return loadData()
  }

  function selectBarangay(name: string) {
    selectedBarangay.value = selectedBarangay.value === name ? '' : name
  }

  /** From the map: the marker's own toggle already decided the value */
  function setSelectedBarangay(name: string) {
    selectedBarangay.value = name
  }

  function selectSkillFilter(name: string) {
    selectedSkill.value = selectedSkill.value === name ? '' : name
  }

  function clearSearch() {
    searchQuery.value = ''
  }

  function clearFilters() {
    searchQuery.value = ''
    selectedSkill.value = ''
    selectedBarangay.value = ''
  }

  /** The barangay's applicants on the town's Skill Tagging page, searched by barangay */
  function viewBarangay(name: string) {
    void router.push({ name: 'municipal-peso-skills-repository', query: { search: name } })
  }

  // ─── Mobile Card View (DESIGN.md 13.2) ───
  function getBarangayCard(row: BarangaySkillRow): SwipeCard {
    const topSkill = row.topSkills[0]?.name
    return {
      title: row.name,
      subtitle: [
        getLpiiBadgeProps(row.lpiiTag).label,
        `${row.applicantsCount} applicant${row.applicantsCount === 1 ? '' : 's'}`,
        topSkill ? `Top: ${topSkill}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    }
  }

  function getBarangaySwipeActions(row: BarangaySkillRow): SwipeAction[] {
    return [
      { id: 'view', label: 'View', icon: Eye, dismiss: false, onSelect: () => viewBarangay(row.name) },
      { id: 'map', label: 'Map', icon: MapPin, dismiss: false, onSelect: () => setSelectedBarangay(row.name) },
    ]
  }

  return {
    municipality,
    detail,
    stats,
    visibleError,
    isLoading: isDetailLoading,
    showLoadingRow,
    tableRows,
    barangayCountLabel,
    barangayKey,
    clearSearch,
    searchQuery,
    selectedSkill,
    selectedBarangay,
    skillFilterOptions,
    filteredBarangays,
    hasActiveFilters,
    refresh,
    selectBarangay,
    setSelectedBarangay,
    selectSkillFilter,
    clearFilters,
    viewBarangay,
    getBarangayCard,
    getBarangaySwipeActions,
  }
}
