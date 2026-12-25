import { computed, onMounted, ref, shallowRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { adminDashboardService } from '@/services/admin/adminDashboardService'
import { userAccountService } from '@/services/admin/userAccountService'
import type { AdminDashboardCounts, DashboardBar } from '@/types/admin/dashboard'

const TOP_TOWNS = 8

/** Largest first, each with its bar's width against the largest */
function toBars(items: DashboardBar[]) {
  const max = Math.max(...items.map((item) => item.value), 1)
  return items
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((item) => ({ ...item, percent: (item.value / max) * 100 }))
}

export function useAdminDashboard() {
  const counts = shallowRef<AdminDashboardCounts | null>(null)
  const towns = shallowRef<DashboardBar[]>([])
  const isLoading = ref(false)
  const loadError = ref('')

  // Incremented per load so an older response can't overwrite a newer one
  let sequence = 0

  async function load(forceRefresh = false) {
    const current = ++sequence
    isLoading.value = true
    loadError.value = ''
    try {
      const [nextCounts, locations] = await Promise.all([
        adminDashboardService.fetchCounts(),
        userAccountService.fetchProfileLocations(forceRefresh),
      ])
      if (current !== sequence) return

      const byTown = new Map<string, DashboardBar>()
      for (const location of locations) {
        const label = location.geographic?.trim()
        if (!label) continue
        const key = label.toLowerCase()
        const town = byTown.get(key) ?? { label, value: 0 }
        town.value += location.total
        byTown.set(key, town)
      }
      counts.value = nextCounts
      towns.value = [...byTown.values()]
    } catch (error) {
      if (current !== sequence) return
      loadError.value = error instanceof Error ? error.message : 'Please try again.'
    } finally {
      if (current === sequence) isLoading.value = false
    }
  }

  onMounted(() => void load())

  const statCards = computed<{ label: string; value: number; to: RouteLocationRaw }[]>(() => {
    const c = counts.value
    if (!c) return []
    return [
      { label: 'Accounts', value: c.accounts, to: { name: 'accounts' } },
      { label: 'Pending accounts', value: c.pendingAccounts, to: { name: 'accounts', query: { status: 'pending' } } },
      { label: 'Companies', value: c.companies, to: { name: 'company' } },
      { label: 'Open privacy requests', value: c.openPrivacyRequests, to: { name: 'privacy-requests' } },
    ]
  })

  const charts = computed(() => [
    { title: 'Accounts by role', bars: toBars(counts.value?.byRole ?? []) },
    { title: `Accounts by municipality (top ${TOP_TOWNS})`, bars: toBars(towns.value).slice(0, TOP_TOWNS) },
  ])

  return {
    isLoading,
    loadError,
    isFirstLoad: computed(() => isLoading.value && !counts.value),
    statCards,
    charts,
    refresh: () => load(true),
  }
}
