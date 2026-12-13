import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Eye, Trash2 } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useWellnessStore } from '@/stores/peso/provincialPeso/wellnessStore'
import {
  WELLNESS_CATEGORY_BADGE,
  WELLNESS_STATUS_BADGE,
  formatWellnessSchedule,
  wellnessPlace,
  wellnessServiceStatus,
} from '@/helpers/peso/provincialPeso/wellnessHelper'
import {
  WELLNESS_CATEGORIES,
  type WellnessCategory,
  type WellnessService,
  type WellnessServiceFilters,
} from '@/types/peso/provincialPeso/wellness'
import { usePesoScope } from '@/composables/peso/usePesoScope'

/** Free Wellness Services: every service held, searched and filtered in the browser, with Add and Delete */
export function useWellnessServices() {
  const { pesoRoute } = usePesoScope()
  const router = useRouter()
  const store = useWellnessStore()
  const { services, isLoadingServices, servicesError, isDeletingServices } = storeToRefs(store)

  onMounted(() => {
    void store.loadServices()
    void store.loadDemonstrators()
  })

  const reload = () => Promise.all([store.loadServices(), store.loadDemonstrators()])

  // ─── Filters ───
  const filters = reactive<WellnessServiceFilters>({ search: '', category: 'ALL', when: 'ALL' })

  const categoryFilterOptions = [
    { value: 'ALL', label: 'All Categories' },
    ...WELLNESS_CATEGORIES.map((category) => ({ value: category, label: category })),
  ]
  const whenFilterOptions = [
    { value: 'ALL', label: 'All Schedules' },
    { value: 'UPCOMING', label: 'Upcoming & Ongoing' },
    { value: 'PAST', label: 'Done' },
  ]

  const rows = computed(() => {
    const search = filters.search.trim().toLowerCase()
    return services.value.filter((service) => {
      if (filters.category !== 'ALL' && !service.categories.includes(filters.category)) return false
      if (filters.when !== 'ALL') {
        const done = wellnessServiceStatus(service) === 'Done'
        if ((filters.when === 'PAST') !== done) return false
      }
      if (!search) return true
      return [service.title, wellnessPlace(service), ...service.demonstrators.map((d) => d.full_name)]
        .join(' ')
        .toLowerCase()
        .includes(search)
    })
  })

  const hasFilters = computed(() => !!filters.search.trim() || filters.category !== 'ALL' || filters.when !== 'ALL')
  const clearFilters = () => Object.assign(filters, { search: '', category: 'ALL', when: 'ALL' })

  // ─── Row display ───
  const schedule = (service: WellnessService) => formatWellnessSchedule(service.starts_at, service.ends_at)
  const place = (service: WellnessService) => wellnessPlace(service)
  const status = (service: WellnessService) => wellnessServiceStatus(service)
  const statusClass = (service: WellnessService) => WELLNESS_STATUS_BADGE[status(service)]
  const categoryClass = (category: WellnessCategory) => WELLNESS_CATEGORY_BADGE[category]

  const openService = (service: WellnessService) =>
    router.push({ name: pesoRoute('provincial-peso-wellness-service-details'), params: { id: service.id } })
  const goToDemonstrators = () => router.push({ name: pesoRoute('provincial-peso-wellness-demonstrators') })
  const openCreate = () => router.push({ name: pesoRoute('provincial-peso-wellness-service-new') })

  // ─── Delete (one, from the row) ───
  const pendingDelete = ref<WellnessService | null>(null)
  const isDeleteOpen = computed({
    get: () => pendingDelete.value !== null,
    set: (open: boolean) => {
      if (!open) pendingDelete.value = null
    },
  })
  const requestDelete = (service: WellnessService) => {
    pendingDelete.value = service
  }
  async function confirmDelete() {
    if (!pendingDelete.value) return
    await store.deleteServices([pendingDelete.value.id])
    pendingDelete.value = null
  }

  // ─── Mobile cards (DESIGN.md §13.2) ───
  const getCard = (service: WellnessService): SwipeCard => ({
    title: service.title,
    subtitle: `${service.categories.join(', ')} · ${schedule(service)}`,
  })

  const getSwipeActions = (service: WellnessService): SwipeAction[] => [
    { id: 'delete', label: 'Delete', icon: Trash2, onSelect: () => requestDelete(service), dismiss: true },
    { id: 'view', label: 'View', icon: Eye, onSelect: () => void openService(service), dismiss: false },
  ]

  return {
    services,
    rows,
    isLoading: isLoadingServices,
    loadError: servicesError,
    reload,
    filters,
    categoryFilterOptions,
    whenFilterOptions,
    hasFilters,
    clearFilters,
    schedule,
    place,
    status,
    statusClass,
    categoryClass,
    openService,
    goToDemonstrators,
    pendingDelete,
    isDeleteOpen,
    isDeleting: isDeletingServices,
    requestDelete,
    confirmDelete,
    getCard,
    getSwipeActions,
    openCreate,
  }
}
