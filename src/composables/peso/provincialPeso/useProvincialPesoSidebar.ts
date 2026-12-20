import type { Component } from 'vue'
import { ENDORSEMENTS_ENABLED } from '@/helpers/common/featureFlags'
import { useRoute } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import {
  BookMarked,
  Building2,
  Database,
  File,
  FileBarChart,
  GalleryHorizontalEnd,
  Hammer,
  IdCardLanyard,
  Landmark,
  LayoutGrid,
  Leaf,
  ListChecks,
  Mail,
  MapPinned,
  Newspaper,
  Phone,
  Plane,
  Search,
  Send,
  SportShoe,
  SquareUser,
  Star,
  Tags,
  TrendingUp,
  UserRoundCog,
} from '@lucide/vue'
import { useSidebar } from '@/components/ui/sidebar'
import { useAuth } from '@/composables/common/useAuth'

export interface ProvincialPesoSidebarItem {
  title: string
  to: RouteLocationRaw & { name: string }
  icon: Component
}

// Items without a page yet point at the dashboard (or company profile) for now
const sddItems: ProvincialPesoSidebarItem[] = [
  { title: 'JobStart', to: { name: 'provincial-peso-dashboard' }, icon: TrendingUp },
  { title: 'Skill Tagging', to: { name: 'provincial-peso-skills-repository' }, icon: Database },
  { title: 'Skill List', to: { name: 'provincial-peso-skill-list' }, icon: ListChecks },
]
const contactSubItems: ProvincialPesoSidebarItem[] = [
  { title: 'Help Center & FAQ', to: { name: 'provincial-peso-dashboard' }, icon: Search },
  { title: 'Submit a Ticket', to: { name: 'provincial-peso-dashboard' }, icon: Mail },
  { title: 'Live Chat', to: { name: 'provincial-peso-dashboard' }, icon: Phone },
  { title: 'Feedbacks', to: { name: 'provincial-peso-dashboard' }, icon: Star },
]
const settingsSubItems: ProvincialPesoSidebarItem[] = [
  { title: 'Company Settings', to: { name: 'provincial-peso-dashboard' }, icon: UserRoundCog },
]

const employmentItems: ProvincialPesoSidebarItem[] = [
  { title: 'Job Fair', to: { name: 'provincial-peso-job-fair' }, icon: IdCardLanyard },
  { title: 'FNPLP / OFW', to: { name: 'provincial-peso-fnplp' }, icon: Plane },
  { title: 'GIP', to: { name: 'provincial-peso-gip' }, icon: SquareUser },
  { title: 'TUPAD', to: { name: 'provincial-peso-tupad' }, icon: Hammer },
  { title: 'SPES', to: { name: 'provincial-peso-spes' }, icon: BookMarked },
  { title: 'Recruitment Activity', to: { name: 'provincial-peso-recruitment-activity' }, icon: MapPinned },
]

// Own buttons beside the sections, so the dropdowns stay short (as on the Municipal PESO sidebar)
const standaloneItems: ProvincialPesoSidebarItem[] = [
  { title: 'Companies', to: { name: 'provincial-peso-registered-companies' }, icon: Building2 },
  { title: 'Skills Training', to: { name: 'provincial-peso-skills-training' }, icon: SportShoe },
  { title: 'Free Wellness Services', to: { name: 'provincial-peso-wellness-services' }, icon: Leaf },
]

const companyItems: ProvincialPesoSidebarItem[] = [
  // Jobseekers and companies the Municipal PESOs endorsed (migration 125); off for now (featureFlags.ts)
  ...(ENDORSEMENTS_ENABLED
    ? [{ title: 'Endorsements', to: { name: 'provincial-peso-endorsements' }, icon: Send }]
    : []),
  { title: 'Reports', to: { name: 'provincial-peso-reports' }, icon: FileBarChart },
  { title: 'Publications', to: { name: 'provincial-peso-publications' }, icon: Newspaper },
  { title: 'Organizational Chart', to: { name: 'provincial-peso-organizational-chart' }, icon: File },
  { title: 'Site Contents', to: { name: 'provincial-peso-site-contents' }, icon: GalleryHorizontalEnd },
]

/** A collapsible sidebar button holding a group of pages */
export interface ProvincialPesoSidebarSection {
  title: string
  icon: Component
  items: ProvincialPesoSidebarItem[]
}

// Collapsible so the sidebar stays short; the section of the open page starts expanded
const sections: ProvincialPesoSidebarSection[] = [
  { title: 'Administrative', icon: Landmark, items: companyItems },
  { title: 'Employment', icon: LayoutGrid, items: employmentItems },
  { title: 'Skills', icon: Tags, items: sddItems },
]

/** The profile menu's Account link (PesoAccount.vue) */
const accountRoute: RouteLocationRaw = { name: 'provincial-peso-account' }

export function useProvincialPesoSidebar() {
  const route = useRoute()
  const { state, isMobile, setOpenMobile } = useSidebar()
  const { displayName, userInitials, userEmail, isVerified, isLoading, handleSignOut } = useAuth()

  function isActive(name: string) {
    return route.name === name
  }

  /** A page or one of its inner pages is open (e.g. provincial-peso-gip-details for GIP) */
  function isItemActive(item: ProvincialPesoSidebarItem) {
    const name = String(route.name ?? '')
    return name === item.to.name || name.startsWith(`${item.to.name}-`)
  }

  /** True when the open page is one of the section's */
  const isSectionActive = (section: ProvincialPesoSidebarSection) => section.items.some(isItemActive)

  /** Called when a nav link is clicked: closes the mobile sheet. On desktop the sidebar stays as it is;
   * only its collapse button folds it. */
  function collapseSidebar() {
    if (isMobile.value) setOpenMobile(false)
  }

  return {
    sddItems,
    contactSubItems,
    settingsSubItems,
    employmentItems,
    companyItems,
    sections,
    standaloneItems,
    isItemActive,
    isSectionActive,
    state,
    isMobile,
    displayName,
    userInitials,
    userEmail,
    isVerified,
    isLoading,
    isActive,
    accountRoute,
    collapseSidebar,
    handleSignOut,
  }
}
