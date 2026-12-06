import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useWellnessStore } from '@/stores/peso/provincialPeso/wellnessStore'
import { useWellnessServiceForm } from '@/composables/peso/provincialPeso/useWellnessServiceForm'
import {
  WELLNESS_CATEGORY_BADGE,
  WELLNESS_STATUS_BADGE,
  formatWellnessSchedule,
  wellnessPlace,
  wellnessServiceStatus,
} from '@/helpers/peso/provincialPeso/wellnessHelper'
import type { WellnessCategory } from '@/types/peso/provincialPeso/wellness'

/** One wellness service (its own page): details, map, demonstrators; Edit and Delete */
export function useWellnessServiceDetails() {
  const route = useRoute()
  const router = useRouter()
  const store = useWellnessStore()
  const { service, isLoadingService, serviceError, isDeletingServices, beneficiaries } = storeToRefs(store)
  const serviceForm = useWellnessServiceForm()

  const serviceId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))

  watch(serviceId, (id) => id && void store.loadService(id), { immediate: true })

  const schedule = computed(() => (service.value ? formatWellnessSchedule(service.value.starts_at, service.value.ends_at) : ''))
  const place = computed(() => (service.value ? wellnessPlace(service.value) : ''))
  const status = computed(() => (service.value ? wellnessServiceStatus(service.value) : null))
  const statusClass = computed(() => (status.value ? WELLNESS_STATUS_BADGE[status.value] : ''))
  const categoryClass = (category: WellnessCategory) => WELLNESS_CATEGORY_BADGE[category]

  /** The pin, when one was set */
  const pin = computed(() =>
    service.value && service.value.latitude !== null && service.value.longitude !== null
      ? { latitude: service.value.latitude, longitude: service.value.longitude }
      : null,
  )
  const directionsUrl = computed(() =>
    pin.value ? `https://www.google.com/maps/dir/?api=1&destination=${pin.value.latitude},${pin.value.longitude}` : '',
  )

  const openEdit = () => service.value && serviceForm.openEdit(service.value)
  const submitService = () => serviceForm.submit()

  // ─── Delete ───
  const isDeleteOpen = ref(false)
  async function confirmDelete() {
    if (!service.value) return
    const removed = await store.deleteServices([service.value.id])
    isDeleteOpen.value = false
    if (removed.length) void router.push({ name: 'provincial-peso-wellness-services' })
  }

  function goBack() {
    if (window.history.state?.back) router.back()
    else void router.push({ name: 'provincial-peso-wellness-services' })
  }

  // ─── Availed: the total, and per category (a person can avail several) ───
  /** The Availed By list of this service, once loaded */
  const serviceBeneficiaries = computed(() => beneficiaries.value.filter((person) => person.service_id === service.value?.id))

  const totalAvailed = computed(() =>
    serviceBeneficiaries.value.length ? serviceBeneficiaries.value.length : (service.value?.beneficiary_count ?? 0),
  )

  const availedByCategory = computed(() =>
    (service.value?.categories ?? []).map((category) => ({
      category,
      count: serviceBeneficiaries.value.filter((person) => person.categories?.includes(category)).length,
    })),
  )

  return {
    service,
    totalAvailed,
    availedByCategory,
    isLoading: isLoadingService,
    loadError: serviceError,
    schedule,
    place,
    status,
    statusClass,
    categoryClass,
    pin,
    directionsUrl,
    serviceForm,
    openEdit,
    submitService,
    isDeleteOpen,
    isDeleting: isDeletingServices,
    confirmDelete,
    goBack,
  }
}
