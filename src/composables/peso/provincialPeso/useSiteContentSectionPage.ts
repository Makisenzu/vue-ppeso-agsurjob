import { computed, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CarouselSlides from '@/components/peso/ProvincialPeso/Administrative/SiteContents/CarouselSlides.vue'
import ProgramCards from '@/components/peso/ProvincialPeso/Administrative/SiteContents/ProgramCards.vue'
import MunicipalityLogos from '@/components/peso/ProvincialPeso/Administrative/SiteContents/MunicipalityLogos.vue'
import PageHeroes from '@/components/peso/ProvincialPeso/Administrative/SiteContents/PageHeroes.vue'
import Achievements from '@/components/peso/ProvincialPeso/Administrative/SiteContents/Achievements.vue'
import NewsPosts from '@/components/peso/ProvincialPeso/Administrative/SiteContents/NewsPosts.vue'
import { findSiteContentSection } from '@/helpers/peso/provincialPeso/siteContentManagerHelper'
import { provideSiteContentEmbedded } from '@/composables/peso/provincialPeso/useSiteContentSection'
import type { SiteContentSectionId } from '@/types/common/siteContent'

/** The editor of each section, with the props it needs. A new section adds one entry here and one in SITE_CONTENT_SECTIONS. */
const SECTION_EDITORS: Record<SiteContentSectionId, { component: Component; props?: Record<string, unknown> }> = {
  'carousel-slides': { component: CarouselSlides },
  'program-cards': { component: ProgramCards },
  'municipality-logos': { component: MunicipalityLogos },
  'page-heroes': {
    component: PageHeroes,
    props: {
      sectionId: 'page-heroes',
      title: 'Page banners',
      description: 'Banners at the top of the public pages outside the landing page.',
      pageKeys: ['what_is_peso'],
    },
  },
  'job-fairs-page': {
    component: PageHeroes,
    props: {
      sectionId: 'job-fairs-page',
      title: 'Job Fairs page',
      description: 'The banner at the top of the Job Fairs page, one for applicants and one for employers.',
      pageKeys: ['job_fairs_applicant', 'job_fairs_employer'],
    },
  },
  achievements: { component: Achievements },
  news: { component: NewsPosts },
}

/**
 * One reusable page for every Site Contents section (route provincial-peso-site-content-section,
 * /site-contents/:section). The :section param picks the editor; an unknown one shows a not-found state.
 */
export function useSiteContentSectionPage() {
  const route = useRoute()
  const router = useRouter()

  // The editors render without their collapsible heading; this page's header shows the title
  provideSiteContentEmbedded()

  const section = computed(() => findSiteContentSection(route.params.section))
  const editor = computed(() => (section.value ? SECTION_EDITORS[section.value.id] : null))

  function goBack() {
    void router.push({ name: 'provincial-peso-site-contents' })
  }

  return { section, editor, goBack }
}
