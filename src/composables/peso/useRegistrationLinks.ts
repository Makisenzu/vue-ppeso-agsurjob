import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { todayIso } from '@/helpers/common/dateRuleHelper'
import {
  endOfDayIso,
  isLinkOpen,
  linkClosingLabel,
  linkStateLabel,
  registrationLinkUrl,
} from '@/helpers/peso/registrationLinkHelper'
import { companyLinkUrl } from '@/helpers/peso/companyLinkHelper'
import { companyLinkService } from '@/services/peso/companyLinkService'
import { registrationLinkService } from '@/services/peso/registrationLinkService'
import type { LinkKind, SharedLinkRow } from '@/types/peso/companyLink'

const PAGE_SIZE = 20

/** What differs between the two kinds of link; everything else on the page is the same */
const KINDS = {
  jobseeker: { service: registrationLinkService, url: registrationLinkUrl, formsRoute: 'provincial-peso-entry-links-forms' },
  company: { service: companyLinkService, url: companyLinkUrl, formsRoute: 'provincial-peso-registered-companies-links-forms' },
}

/**
 * Registration Links page, for jobseekers (migration 170) or companies (184): the office's links a page at a time, a form to create one,
 * and per link: copy, open, turn off / on, see its forms.
 */
export function useRegistrationLinks(kind: LinkKind = 'jobseeker') {
  const { service, url: linkUrl, formsRoute } = KINDS[kind]
  const router = useRouter()
  const toastAlert = useToastAlert()
  const { pesoRoute } = usePesoScope()

  const links = ref<SharedLinkRow[]>([])
  const total = ref(0)
  const page = ref(1)
  const isLoading = ref(false)
  const loadError = ref<string | null>(null)
  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

  // A newer request wins: an older response never overwrites it
  let requestSeq = 0

  async function loadPage(target = page.value) {
    const seq = ++requestSeq
    isLoading.value = true
    loadError.value = null
    try {
      const result = await service.fetchLinksPage(target, PAGE_SIZE)
      if (seq !== requestSeq) return
      links.value = result.rows
      total.value = result.total
      page.value = target
    } catch (error) {
      if (seq !== requestSeq) return
      loadError.value = error instanceof Error ? error.message : 'Could not load the registration links.'
    } finally {
      if (seq === requestSeq) isLoading.value = false
    }
  }

  function goToPage(target: number) {
    if (target >= 1 && target <= totalPages.value) loadPage(target)
  }

  // ─── New link ───
  const newLabel = ref('')
  const newClosesOn = ref('')
  const isCreating = ref(false)
  const minClosingDate = todayIso()

  async function createLink() {
    const label = newLabel.value.trim()
    if (!label) {
      toastAlert.error('Name needed', 'Give the link a name, like the event or barangay it is for.')
      return
    }
    isCreating.value = true
    try {
      const created = await service.createLink(label, endOfDayIso(newClosesOn.value))
      newLabel.value = ''
      newClosesOn.value = ''
      await copyLink(created, 'Link created and copied')
      await loadPage(1)
    } catch (error) {
      toastAlert.error('Not created', error instanceof Error ? error.message : 'Could not create the link.')
    } finally {
      isCreating.value = false
    }
  }

  // ─── Per link ───
  const busyLinkId = ref<string | null>(null)

  async function copyLink(link: SharedLinkRow, title = 'Link copied') {
    const url = linkUrl(link.token)
    try {
      await navigator.clipboard.writeText(url)
      toastAlert.success(title, url)
    } catch {
      toastAlert.error('Copy failed', `Copy it by hand: ${url}`)
    }
  }

  function openLink(link: SharedLinkRow) {
    window.open(linkUrl(link.token), '_blank', 'noopener')
  }

  async function setActive(link: SharedLinkRow, isActive: boolean) {
    busyLinkId.value = link.id
    try {
      const updated = await service.updateLink(link.id, { is_active: isActive })
      links.value = links.value.map((row) => (row.id === updated.id ? updated : row))
      toastAlert.success(isActive ? 'Link turned on' : 'Link turned off', updated.label)
    } catch (error) {
      toastAlert.error('Not changed', error instanceof Error ? error.message : 'Could not update the link.')
    } finally {
      busyLinkId.value = null
    }
  }

  function viewForms(link?: SharedLinkRow) {
    router.push({
      name: pesoRoute(formsRoute),
      query: link ? { link: link.id } : undefined,
    })
  }

  onMounted(() => loadPage(1))

  return {
    links,
    total,
    page,
    totalPages,
    isLoading,
    loadError,
    loadPage,
    goToPage,
    newLabel,
    newClosesOn,
    minClosingDate,
    isCreating,
    createLink,
    busyLinkId,
    copyLink,
    openLink,
    setActive,
    viewForms,
    isLinkOpen,
    linkStateLabel,
    linkClosingLabel,
  }
}
