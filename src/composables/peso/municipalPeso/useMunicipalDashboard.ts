import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { useColorMode } from '@vueuse/core'
import type { MagicBentoItem } from '@/components/MagicBento.vue'
import { municipalDashboardService } from '@/services/peso/municipalPeso/municipalDashboardService'
import type { MunicipalDashboard } from '@/types/peso/municipalPeso/dashboard'

interface DashboardStat {
  id: 'jobseekers' | 'vacancies' | 'companies' | 'endorsements'
  label: string
  value: number
  hint: string
  /** Where the number comes from; none when the town has no page for it yet */
  to?: RouteLocationRaw
}

/** Municipal PESO home: the town's jobseekers, vacancies, companies, endorsements and top skills */
export function useMunicipalDashboard() {
  const router = useRouter()
  const colorMode = useColorMode()
  const data = ref<MunicipalDashboard | null>(null)
  const isLoading = ref(false)
  const loadError = ref('')

  async function load() {
    isLoading.value = true
    loadError.value = ''
    try {
      data.value = await municipalDashboardService.fetchDashboard()
    } catch (error: unknown) {
      loadError.value = error instanceof Error ? error.message : 'Failed to load the dashboard.'
    } finally {
      isLoading.value = false
    }
  }
  onMounted(load)

  /** Loaded, but admin hasn't set the account's City / Municipality */
  const hasNoTown = computed(() => !!data.value && !data.value.municipality)

  const stats = computed<DashboardStat[]>(() => {
    const d = data.value
    if (!d?.municipality) return []
    const jobseekers = d.jobseekers ?? { total: 0, thisMonth: 0, unemployed: 0, employed: 0, pwd: 0, fourPs: 0 }
    const vacancies = d.vacancies ?? { open: 0, slots: 0, total: 0 }
    const companies = d.companies ?? { verified: 0, pending: 0, total: 0 }
    const endorsements = d.endorsements ?? { pending: 0, accepted: 0, returned: 0 }
    return [
      {
        id: 'jobseekers',
        label: 'Registered jobseekers',
        value: jobseekers.total,
        hint: `${jobseekers.thisMonth.toLocaleString()} this month · ${jobseekers.unemployed.toLocaleString()} unemployed`,
        to: { name: 'municipal-peso-entry' },
      },
      {
        id: 'vacancies',
        label: 'Open vacancies',
        value: vacancies.open,
        hint: `${vacancies.slots.toLocaleString()} slots from companies in town`,
      },
      {
        id: 'companies',
        label: 'Companies',
        value: companies.total,
        hint: `${companies.verified.toLocaleString()} verified · ${companies.pending.toLocaleString()} pending`,
        to: { name: 'municipal-peso-endorsements' },
      },
      {
        id: 'endorsements',
        label: 'Endorsements waiting',
        value: endorsements.pending,
        hint: `${endorsements.accepted.toLocaleString()} accepted · ${endorsements.returned.toLocaleString()} returned`,
        to: { name: 'municipal-peso-endorsements' },
      },
    ]
  })

  const groups = computed(() => {
    const j = data.value?.jobseekers
    if (!j) return []
    return [
      { label: 'Employed', value: j.employed },
      { label: 'Unemployed', value: j.unemployed },
      { label: 'PWD', value: j.pwd },
      { label: '4Ps', value: j.fourPs },
    ]
  })

  // ─── Totals as MagicBento cards (the app's light / dark mode; clickable when the number has a page) ───
  const bentoTheme = computed<'dark' | 'light'>(() => (colorMode.state.value === 'dark' ? 'dark' : 'light'))

  /** Bento order: two totals, skills (2×2), groups (2×2), two totals. The 2×2 cards are filled by the page's slots. */
  const bentoItems = computed<MagicBentoItem[]>(() => {
    const total = (id: DashboardStat['id']): MagicBentoItem[] => {
      const stat = stats.value.find((s) => s.id === id)
      if (!stat) return []
      return [{
        id: stat.id,
        label: stat.label,
        title: stat.value.toLocaleString(),
        description: stat.hint,
        onClick: stat.to ? () => router.push(stat.to!) : undefined,
      }]
    }
    return [
      ...total('jobseekers'),
      ...total('vacancies'),
      { id: 'skills', colSpan: 2, rowSpan: 2 },
      { id: 'groups', colSpan: 2, rowSpan: 2 },
      ...total('companies'),
      ...total('endorsements'),
    ]
  })

  /** Jobseekers bar chart: each group's bar height as a share of the largest group */
  const groupBars = computed(() => {
    const max = Math.max(1, ...groups.value.map((g) => g.value))
    return groups.value.map((g) => ({ ...g, percent: (g.value / max) * 100 }))
  })

  const topSkills = computed(() => data.value?.topSkills ?? [])
  const topSkillMax = computed(() => Math.max(1, ...topSkills.value.map((skill) => skill.count)))

  return {
    municipality: computed(() => data.value?.municipality ?? ''),
    isLoading,
    loadError,
    hasNoTown,
    stats,
    bentoItems,
    bentoTheme,
    groups,
    groupBars,
    topSkills,
    topSkillMax,
    load,
  }
}
