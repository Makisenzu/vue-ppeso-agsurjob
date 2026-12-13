import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useMunicipalVacancyStore } from '@/stores/peso/municipalPeso/municipalVacancyStore'
import { useJobVacancyMatchingStore } from '@/stores/common/jobVacancyMatchingStore'
import { municipalVacancyService } from '@/services/peso/municipalPeso/municipalVacancyService'
import {
  COVERAGE_BADGE_CLASSES,
  COVERAGE_LABELS,
  VACANCY_SOURCE_LABELS,
  toSkillSupplyPoints,
  vacancyCoverage,
} from '@/helpers/peso/municipalPeso/municipalVacancyHelper'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'
import type { JobVacancyDetailSource } from '@/helpers/common/jobVacancyHelper'
import type { JobVacancyMatching } from '@/types/common/jobVacancy'
import type { MunicipalVacancySkillSupply } from '@/types/peso/municipalPeso/vacancy'

/**
 * Municipal PESO → Vacancies → one vacancy (route municipal-peso-vacancy, view only): the row from the list
 * (company, place, source, the town's supply) and the vacancy's full details and skills.
 */
export function useMunicipalVacancyDetails() {
  const route = useRoute()
  const store = useMunicipalVacancyStore()
  const { rows, isLoading: isListLoading, loadError } = storeToRefs(store)
  const { filters } = store
  const matchingStore = useJobVacancyMatchingStore()

  const rowId = computed(() => `${String(route.params.source ?? '')}:${String(route.params.id ?? '')}`)
  const row = computed(() => rows.value.find((item) => item.row_id === rowId.value) ?? null)

  const vacancy = ref<JobVacancyDetailSource | null>(null)
  const matching = ref<JobVacancyMatching | null>(null)
  const skillSupply = ref<MunicipalVacancySkillSupply[]>([])
  const isVacancyLoading = ref(false)
  const vacancyError = ref('')

  async function loadVacancy(vacancyId: string | undefined) {
    vacancy.value = null
    matching.value = null
    skillSupply.value = []
    vacancyError.value = ''
    if (!vacancyId) return
    isVacancyLoading.value = true
    try {
      // Supply is counted the way the list counts it (unemployed or all jobseekers)
      const [details, skills, supply] = await Promise.all([
        municipalVacancyService.fetchVacancy(vacancyId),
        matchingStore.loadMatching(vacancyId),
        municipalVacancyService.fetchSkillSupply(vacancyId, filters.supply),
      ])
      // Ignore a late answer after the user moved to another vacancy
      if (row.value?.vacancy_id !== vacancyId) return
      vacancy.value = details
      matching.value = skills
      skillSupply.value = supply
    } catch (error: unknown) {
      vacancyError.value = error instanceof Error ? error.message : 'Failed to load the vacancy.'
    } finally {
      isVacancyLoading.value = false
    }
  }

  // Opened from a link or after a reload, the list is not loaded yet
  store.ensureLoaded()
  watch(() => row.value?.vacancy_id, loadVacancy, { immediate: true })

  const isLoading = computed(() => isListLoading.value || isVacancyLoading.value)
  const errorMessage = computed(() => loadError.value || vacancyError.value)
  const isNotFound = computed(() => !isLoading.value && !errorMessage.value && (!row.value || (!vacancy.value && !isVacancyLoading.value)))

  /** What the list no longer shows: where the opening is and how the town's supply compares */
  const summary = computed(() => {
    const r = row.value
    if (!r) return []
    const items = [
      { label: 'Company', value: r.employer_name },
      { label: 'Location', value: r.place },
      { label: 'Source', value: VACANCY_SOURCE_LABELS[r.source] },
    ]
    if (r.source === 'job_fair') {
      items.push(
        { label: 'Job Fair', value: r.job_fair_title ?? '—' },
        { label: 'Held by', value: r.job_fair_town ?? 'PPESO' },
        { label: 'Job Fair Date', value: formatDisplayDateInWords(r.job_fair_date, '—') },
      )
    }
    if (r.source === 'recruitment_activity') {
      items.push(
        { label: 'Activity', value: r.activity_type ?? '—' },
        { label: 'Held by', value: r.activity_town ?? 'PPESO' },
        { label: 'Activity Date', value: formatDisplayDateInWords(r.activity_date, '—') },
      )
    }
    return items
  })

  /** The town's supply, skill by skill */
  const stats = computed(() => {
    const r = row.value
    if (!r) return []
    return [
      { label: 'Slots', value: r.slots.toLocaleString() },
      { label: 'Jobseekers Ready', value: r.ready === null ? '—' : r.ready.toLocaleString() },
      { label: 'Partly Skilled', value: r.partial === null ? '—' : r.partial.toLocaleString() },
    ]
  })
  const chartData = computed(() => (row.value ? toSkillSupplyPoints(skillSupply.value, row.value.slots) : []))
  /** Skills the chart leaves out: not on the skill list, so no one can be matched on them */
  const unlinkedSkills = computed(() => skillSupply.value.filter((skill) => skill.holders === null).map((skill) => skill.skill_name))

  const coverageLabel = computed(() => (row.value ? COVERAGE_LABELS[vacancyCoverage(row.value)] : ''))
  const coverageClass = computed(() => (row.value ? COVERAGE_BADGE_CLASSES[vacancyCoverage(row.value)] : ''))

  return {
    row,
    vacancy,
    matching,
    summary,
    stats,
    chartData,
    unlinkedSkills,
    coverageLabel,
    coverageClass,
    isLoading,
    errorMessage,
    isNotFound,
  }
}
