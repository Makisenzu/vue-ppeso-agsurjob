import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Settings2 } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useSiteContentManagerStore } from '@/stores/peso/provincialPeso/siteContentManagerStore'
import { useProgramCardManagerStore } from '@/stores/peso/provincialPeso/programCardManagerStore'
import { useMunicipalityLogoManagerStore } from '@/stores/peso/provincialPeso/municipalityLogoManagerStore'
import { usePageHeroManagerStore } from '@/stores/peso/provincialPeso/pageHeroManagerStore'
import { useAchievementManagerStore } from '@/stores/peso/provincialPeso/achievementManagerStore'
import { useNewsManagerStore } from '@/stores/peso/provincialPeso/newsManagerStore'
import { getNewsPostState } from '@/helpers/common/newsHelper'
import { SITE_CONTENT_SECTIONS, getSiteContentState } from '@/helpers/peso/provincialPeso/siteContentManagerHelper'
import {
  LANDING_MUNICIPALITIES,
  LANDING_PROGRAMS,
  type PublicPage,
  type SiteContentSectionId,
  type SiteContentSectionMeta,
} from '@/types/common/siteContent'

export interface SiteContentOverviewRow extends SiteContentSectionMeta {
  items: string
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/**
 * Site Contents overview: one table row per section with what it holds; Manage opens the section's
 * page (SiteContentSectionPage). Reads the same stores as the editors, so counts stay current.
 */
export function useSiteContentsOverview() {
  const router = useRouter()
  const slideStore = useSiteContentManagerStore()
  const programStore = useProgramCardManagerStore()
  const logoStore = useMunicipalityLogoManagerStore()
  const heroStore = usePageHeroManagerStore()
  const achievementStore = useAchievementManagerStore()
  const newsStore = useNewsManagerStore()

  const { contents } = storeToRefs(slideStore)
  const { cards } = storeToRefs(programStore)
  const { logos } = storeToRefs(logoStore)
  const { heroes } = storeToRefs(heroStore)
  const { achievements } = storeToRefs(achievementStore)
  const { posts: newsPosts } = storeToRefs(newsStore)

  // Every section loads here for its count
  onMounted(() => {
    void slideStore.fetchContents()
    void programStore.fetchCards()
    void logoStore.fetchLogos()
    void heroStore.fetchHeroes()
    void achievementStore.fetchAchievements()
    void newsStore.fetchPosts()
  })

  const bannersSet = (pages: PublicPage[]) =>
    heroes.value.filter((hero) => pages.includes(hero.page) && hero.image_url).length

  const items = computed<Record<SiteContentSectionId, string>>(() => {
    const live = contents.value.filter((row) => getSiteContentState(row) === 'Live').length
    return {
      'carousel-slides': `${plural(contents.value.length, 'slide')} · ${live} live`,
      'program-cards': `${cards.value.filter((card) => card.image_url).length} of ${LANDING_PROGRAMS.length} photos`,
      'municipality-logos': `${logos.value.filter((logo) => logo.image_url).length} of ${LANDING_MUNICIPALITIES.length} logos`,
      'page-heroes': `${bannersSet(['what_is_peso'])} of 1 banner`,
      'job-fairs-page': `${bannersSet(['job_fairs_applicant', 'job_fairs_employer'])} of 2 banners`,
      achievements: plural(achievements.value.length, 'achievement'),
      news: `${plural(newsPosts.value.length, 'post')} · ${newsPosts.value.filter((post) => getNewsPostState(post) === 'Published').length} published`,
    }
  })

  const rows = computed<SiteContentOverviewRow[]>(() =>
    SITE_CONTENT_SECTIONS.map((section) => ({ ...section, items: items.value[section.id] })),
  )

  /** Every section opens the same reusable page; :section picks its editor */
  function openSection(id: SiteContentSectionId) {
    void router.push({ name: 'provincial-peso-site-content-section', params: { section: id } })
  }

  // ─── Mobile Card View (DESIGN.md 13.2) ───
  function getSectionCard(row: SiteContentOverviewRow): SwipeCard {
    return { title: row.title, subtitle: `${row.shownOn} · ${row.items}` }
  }
  /** Manage only; sections are fixed, so there is nothing to delete */
  function getSectionSwipeActions(row: SiteContentOverviewRow): SwipeAction[] {
    return [{ id: 'manage', label: 'Manage', icon: Settings2, dismiss: false, onSelect: () => openSection(row.id) }]
  }

  return {
    rows,
    openSection,
    getSectionCard,
    getSectionSwipeActions,
  }
}
