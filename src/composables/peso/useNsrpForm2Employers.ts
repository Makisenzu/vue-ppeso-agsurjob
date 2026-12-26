import { computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useDebounceFn } from '@vueuse/core'
import { FileText } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { NsrpForm2Employer } from '@/types/peso/nsrpForm2'
import { getNsrpForm2Routes } from '@/helpers/peso/nsrpForm2RouteHelper'
import { AGSUR_MUNICIPALITIES } from '@/helpers/peso/provincialPeso/excelImportHelper'
import { NSRP_FORM2_PAGE_SIZE, useNsrpForm2Store } from '@/stores/peso/nsrpForm2Store'
import { usePesoScope } from '@/composables/peso/usePesoScope'

/** Employers in one PDF: keeps the link to the preview short and the file quick to make */
export const MAX_FORM2_EMPLOYERS = 50

/** NSRP Form 2 page (both PESOs): pick the employers whose form to generate */
export function useNsrpForm2Employers() {
  const store = useNsrpForm2Store()
  const { search, municipality, page, employers, total, isLoading, errorMessage, selectedIds } = storeToRefs(store)
  const router = useRouter()
  const { isMunicipal } = usePesoScope()

  // ─── List ───
  const municipalityOptions = [
    { value: 'ALL', label: 'All Municipalities' },
    ...AGSUR_MUNICIPALITIES.map((name) => ({ value: name, label: name })),
  ]

  /** Page 1 of the new search; the page watcher loads it when the page changes */
  const reloadFromStart = () => {
    if (page.value === 1) void store.loadEmployers()
    else page.value = 1
  }
  watch(search, useDebounceFn(reloadFromStart, 300))
  watch(municipality, reloadFromStart)
  watch(page, () => void store.loadEmployers())
  onMounted(() => void store.loadEmployers())

  const getLocation = (row: NsrpForm2Employer) => [row.city_municipality, row.province].filter(Boolean).join(', ') || '—'

  // ─── Selection ───
  const isSelected = (row: NsrpForm2Employer) => selectedIds.value.includes(row.id)
  const isFull = computed(() => selectedIds.value.length >= MAX_FORM2_EMPLOYERS)

  function toggle(row: NsrpForm2Employer, value: boolean) {
    const others = selectedIds.value.filter((id) => id !== row.id)
    selectedIds.value = value ? [...others, row.id].slice(0, MAX_FORM2_EMPLOYERS) : others
  }

  /** The header checkbox: every employer of the page shown */
  function togglePage(value: boolean) {
    const pageIds = employers.value.map((row) => row.id)
    const others = selectedIds.value.filter((id) => !pageIds.includes(id))
    selectedIds.value = value ? [...others, ...pageIds].slice(0, MAX_FORM2_EMPLOYERS) : others
  }

  const pageSelection = computed<boolean | 'indeterminate'>(() => {
    const count = employers.value.filter(isSelected).length
    return count > 0 && count === employers.value.length ? true : count > 0 ? 'indeterminate' : false
  })

  const clearSelection = () => (selectedIds.value = [])

  // ─── Generate ───
  const openForms = (ids: string[]) =>
    void router.push({ name: getNsrpForm2Routes(isMunicipal.value).generate, query: { employers: ids.join(',') } })
  const generateOne = (row: NsrpForm2Employer) => openForms([row.id])
  const generateSelected = () => openForms(selectedIds.value)

  const getRowCard = (row: NsrpForm2Employer): SwipeCard => ({ title: row.business_name, subtitle: getLocation(row) })
  const getRowSwipeActions = (row: NsrpForm2Employer): SwipeAction[] => [
    { id: 'generate', label: 'Generate', icon: FileText, onSelect: () => generateOne(row) },
  ]

  return {
    search,
    municipality,
    municipalityOptions,
    page,
    pageSize: NSRP_FORM2_PAGE_SIZE,
    employers,
    total,
    isLoading,
    errorMessage,
    getLocation,
    selectedCount: computed(() => selectedIds.value.length),
    maxEmployers: MAX_FORM2_EMPLOYERS,
    isFull,
    isSelected,
    toggle,
    togglePage,
    pageSelection,
    clearSelection,
    generateOne,
    generateSelected,
    getRowCard,
    getRowSwipeActions,
  }
}
