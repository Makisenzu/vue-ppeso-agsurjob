import type { Component } from 'vue'
import { ENDORSEMENTS_ENABLED } from '@/helpers/common/featureFlags'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import {
  BookMarked,
  BriefcaseBusiness,
  FileBarChart,
  Building2,
  Hammer,
  IdCardLanyard,
  LayoutDashboard,
  LayoutGrid,
  Leaf,
  Map as MapIcon,
  MapPinned,
  Send,
  SportShoe,
  SquareUser,
  Tags,
  UsersRound,
} from '@lucide/vue'
import { useSidebar } from '@/components/ui/sidebar'
import { useAuth } from '@/composables/common/useAuth'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useMunicipalityLogo } from '@/composables/common/useMunicipalityLogo'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/common/auth'
import { mediaService } from '@/services/common/mediaService'
import agsurSeal from '@/assets/images/agsur.png'

export interface MunicipalPesoSidebarItem {
  title: string
  to: RouteLocationRaw & { name: string }
  icon: Component
  /** Route names (besides `to`) that keep the item highlighted */
  activeFor?: string[]
  /** Any route whose name starts with this keeps the item highlighted (a program's inner pages) */
  activePrefix?: string
}

const generalItems: MunicipalPesoSidebarItem[] = [
  { title: 'Dashboard', to: { name: 'municipal-peso-dashboard' }, icon: LayoutDashboard },
  { title: 'Reports', to: { name: 'municipal-peso-reports' }, icon: FileBarChart, activePrefix: 'municipal-peso-reports' },
]

const registryItems: MunicipalPesoSidebarItem[] = [
  {
    title: 'Jobseekers',
    to: { name: 'municipal-peso-entry' },
    icon: UsersRound,
    activeFor: ['municipal-peso-entry-new', 'municipal-peso-entry-details'],
    activePrefix: 'municipal-peso-entry-',
  },
  { title: 'Skill Tagging', to: { name: 'municipal-peso-skills-repository' }, icon: Tags },
  { title: 'Skill Mapping', to: { name: 'municipal-peso-skill-mapping' }, icon: MapIcon },
]

// The town's own programs (migrations 148, 156): Provincial PESO never sees these records
const programItems: MunicipalPesoSidebarItem[] = [
  { title: 'Job Fair', to: { name: 'municipal-peso-job-fair' }, icon: IdCardLanyard, activePrefix: 'municipal-peso-job-fair' },
  { title: 'GIP', to: { name: 'municipal-peso-gip' }, icon: SquareUser, activePrefix: 'municipal-peso-gip' },
  { title: 'TUPAD', to: { name: 'municipal-peso-tupad' }, icon: Hammer, activePrefix: 'municipal-peso-tupad' },
  { title: 'SPES', to: { name: 'municipal-peso-spes' }, icon: BookMarked, activePrefix: 'municipal-peso-spes' },
  {
    title: 'Recruitment Activity',
    to: { name: 'municipal-peso-recruitment-activity' },
    icon: MapPinned,
    activePrefix: 'municipal-peso-recruitment-activity',
  },
]

// Own buttons beside the sections, so Programs stays short
const standaloneItems: MunicipalPesoSidebarItem[] = [
  { title: 'Vacancies', to: { name: 'municipal-peso-vacancies' }, icon: BriefcaseBusiness, activeFor: ['municipal-peso-vacancy'] },
  {
    title: 'Companies',
    to: { name: 'municipal-peso-registered-companies' },
    icon: Building2,
    activePrefix: 'municipal-peso-registered-companies',
  },
  {
    title: 'Skills Training',
    to: { name: 'municipal-peso-skills-training' },
    icon: SportShoe,
    activePrefix: 'municipal-peso-skills-training',
    activeFor: ['municipal-peso-training-recommendations'],
  },
  {
    title: 'Free Wellness Services',
    to: { name: 'municipal-peso-wellness-services' },
    icon: Leaf,
    activePrefix: 'municipal-peso-wellness',
  },
]

/** A collapsible sidebar button holding a group of pages */
export interface MunicipalPesoSidebarSection {
  title: string
  icon: Component
  items: MunicipalPesoSidebarItem[]
}

// Collapsible so the sidebar stays short; the section of the open page starts expanded
const sections: MunicipalPesoSidebarSection[] = [
  { title: 'Registry', icon: UsersRound, items: registryItems },
  { title: 'Programs', icon: LayoutGrid, items: programItems },
]

/** The profile menu's Account link (PesoAccount.vue) */
const accountRoute: RouteLocationRaw = { name: 'municipal-peso-account' }

// Endorsements are off for now (featureFlags.ts): the "Provincial PESO" section hides while it is empty
const coordinationItems: MunicipalPesoSidebarItem[] = ENDORSEMENTS_ENABLED
  ? [{ title: 'Endorsements', to: { name: 'municipal-peso-endorsements' }, icon: Send }]
  : []

export function useMunicipalPesoSidebar() {
  const route = useRoute()
  const { state, isMobile, setOpenMobile } = useSidebar()
  const { displayName, userInitials, userEmail, isVerified, isLoading, handleSignOut } = useAuth()
  const { municipality } = usePesoScope()
  const { profileMedia } = storeToRefs(useAuthStore())

  // The town's logo sits after the province logo, and is the account's picture until admin sets one
  const { logoUrl: townLogoUrl } = useMunicipalityLogo(municipality)
  /** Collapsed sidebar: the town's logo, or the PGAS seal until the town has one */
  const collapsedLogo = computed(() =>
    townLogoUrl.value
      ? { src: townLogoUrl.value, alt: `${municipality.value} logo` }
      : { src: agsurSeal, alt: 'Province of Agusan del Sur seal' }
  )

  const avatarUrl = computed<string | null>(() => {
    const latest = profileMedia.value[0]
    return latest?.path ? mediaService.getPublicUrl(latest.path) : townLogoUrl.value
  })

  function isActive(item: MunicipalPesoSidebarItem) {
    const name = String(route.name ?? '')
    return (
      name === item.to.name ||
      (item.activeFor ?? []).includes(name) ||
      (!!item.activePrefix && name.startsWith(item.activePrefix))
    )
  }

  /** True when the open page is one of the section's */
  const isSectionActive = (section: MunicipalPesoSidebarSection) => section.items.some(isActive)

  /** Closes the mobile sheet after a link is picked; the desktop sidebar stays as it is */
  function collapseSidebar() {
    if (isMobile.value) setOpenMobile(false)
  }

  return {
    generalItems,
    registryItems,
    programItems,
    sections,
    standaloneItems,
    coordinationItems,
    accountRoute,
    townLogoUrl,
    collapsedLogo,
    avatarUrl,
    townLabel: computed(() => (municipality.value ? `${municipality.value} PESO` : 'Municipal PESO')),
    state,
    isMobile,
    displayName,
    userInitials,
    userEmail,
    isVerified,
    isLoading,
    isActive,
    isSectionActive,
    collapseSidebar,
    handleSignOut,
  }
}
