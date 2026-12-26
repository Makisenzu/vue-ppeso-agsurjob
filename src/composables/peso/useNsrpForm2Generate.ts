import { computed, onScopeDispose, ref, watch } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { useDebounceFn } from '@vueuse/core'
import { downloadBlob, printPdfBlob } from '@/helpers/common/htmlPdfHelper'
import { renderPdfPages } from '@/helpers/common/pdfPreviewHelper'
import { buildNsrpForm2Pdf, nsrpForm2FileName } from '@/helpers/peso/nsrpForm2PdfHelper'
import { getNsrpForm2Routes } from '@/helpers/peso/nsrpForm2RouteHelper'
import { getRegisteredCompanyRoutes } from '@/helpers/peso/provincialPeso/registeredCompanyHelper'
import { nsrpForm2Service } from '@/services/peso/nsrpForm2Service'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { MAX_FORM2_EMPLOYERS } from '@/composables/peso/useNsrpForm2Employers'
import type { NsrpForm2Entry } from '@/types/peso/nsrpForm2'

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback)

/**
 * Generate page of NSRP Form 2: the employers in the link (?employers=id,id), the vacancies to print for each,
 * a preview of the employer opened, and one PDF of them all.
 */
export function useNsrpForm2Generate() {
  const route = useRoute()
  const toastAlert = useToastAlert()
  const { isMunicipal } = usePesoScope()

  /** Back to where the form was opened: a company's page (?company=id), the Companies list or the employer picker */
  const backLink = computed<{ label: string; to: RouteLocationRaw }>(() => {
    if (!isMunicipal.value) {
      const { list, review } = getRegisteredCompanyRoutes('provincial_peso')
      if (route.query.company) {
        return { label: 'Back to Company', to: { name: review, params: { companyId: String(route.query.company) } } }
      }
      if (route.query.from === 'companies') return { label: 'Back to Registered Companies', to: { name: list } }
    }
    return { label: 'Back to Employers', to: { name: getNsrpForm2Routes(isMunicipal.value).list } }
  })

  // ─── Employers of the link ───
  const entries = ref<NsrpForm2Entry[]>([])
  const isLoading = ref(false)
  const loadError = ref<string | null>(null)
  const activeId = ref<string | null>(null)
  /** Vacancies unticked by the user; every open one is printed at first */
  const skippedVacancyIds = ref<string[]>([])
  let loadRequest = 0

  async function load() {
    const ids = [...new Set(String(route.query.employers ?? '').split(',').filter(Boolean))].slice(0, MAX_FORM2_EMPLOYERS)
    const current = ++loadRequest
    entries.value = []
    skippedVacancyIds.value = []
    loadError.value = null
    if (ids.length === 0) return
    isLoading.value = true
    try {
      const rows = await nsrpForm2Service.fetchEntries(ids)
      if (current !== loadRequest) return
      entries.value = rows
      activeId.value = rows[0]?.establishment.id ?? null
    } catch (error: unknown) {
      if (current === loadRequest) loadError.value = messageOf(error, 'Failed to load the employers.')
    } finally {
      if (current === loadRequest) isLoading.value = false
    }
  }
  watch(() => route.query.employers, load, { immediate: true })

  // ─── Vacancies to print ───
  const isVacancyIncluded = (id: string) => !skippedVacancyIds.value.includes(id)
  function toggleVacancy(id: string, value: boolean) {
    const others = skippedVacancyIds.value.filter((skipped) => skipped !== id)
    skippedVacancyIds.value = value ? others : [...others, id]
  }

  const printedEntries = computed<NsrpForm2Entry[]>(() =>
    entries.value.map((entry) => ({ ...entry, vacancies: entry.vacancies.filter((row) => isVacancyIncluded(row.id)) })),
  )

  // ─── Preview: only the open employer, so a long list stays fast ───
  const activeEntry = computed(() => printedEntries.value.find((entry) => entry.establishment.id === activeId.value) ?? null)
  const previewPages = ref<string[]>([])
  const isRendering = ref(false)
  const previewError = ref<string | null>(null)
  let previewRequest = 0

  async function renderPreview() {
    const entry = activeEntry.value
    const current = ++previewRequest
    previewError.value = null
    if (!entry) {
      previewPages.value = []
      isRendering.value = false
      return
    }
    isRendering.value = true
    try {
      const pages = await renderPdfPages(await buildNsrpForm2Pdf([entry]))
      if (current === previewRequest) previewPages.value = pages
    } catch (error: unknown) {
      if (current !== previewRequest) return
      previewPages.value = []
      previewError.value = messageOf(error, 'Could not show the form.')
    } finally {
      if (current === previewRequest) isRendering.value = false
    }
  }
  watch(activeEntry, useDebounceFn(renderPreview, 150))
  onScopeDispose(() => {
    loadRequest++
    previewRequest++
  })

  // ─── Print / download ───
  const busy = ref<'print' | 'download' | null>(null)

  async function run(kind: 'print' | 'download') {
    if (busy.value || printedEntries.value.length === 0) return
    busy.value = kind
    try {
      const pdf = await buildNsrpForm2Pdf(printedEntries.value, { autoPrint: kind === 'print' })
      if (kind === 'print') printPdfBlob(pdf)
      else downloadBlob(pdf, nsrpForm2FileName(printedEntries.value))
    } catch (error: unknown) {
      toastAlert.error('NSRP Form 2 Failed', messageOf(error, 'Unable to generate the form.'))
    } finally {
      busy.value = null
    }
  }

  return {
    backLink,
    entries,
    isLoading,
    loadError,
    load,
    activeId,
    isVacancyIncluded,
    toggleVacancy,
    previewPages,
    isRendering,
    previewError,
    renderPreview,
    busy,
    print: () => run('print'),
    download: () => run('download'),
  }
}
