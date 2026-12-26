import { computed, type Component } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { storeToRefs } from 'pinia'
import {
  BookOpen,
  BookOpenCheck,
  Building2,
  Code,
  Database,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Map as MapIcon,
  ShieldCheck,
  ShieldUser,
  UsersRound,
} from '@lucide/vue'
import { useSidebar } from '@/components/ui/sidebar'
import { useAuth } from '@/composables/common/useAuth'
import { mediaService } from '@/services/common/mediaService'
import { useAuthStore } from '@/stores/common/auth'

export interface AdminSidebarItem {
  title: string
  to: RouteLocationRaw & { name: string }
  icon: Component
  /** Route names (besides `to`) that keep the item highlighted */
  activeFor?: string[]
}

/** A collapsible sidebar button holding a group of pages */
export interface AdminSidebarSection {
  title: string
  icon: Component
  items: AdminSidebarItem[]
}

const generalItems: AdminSidebarItem[] = [
  { title: 'Dashboard', to: { name: 'admin-dashboard' }, icon: LayoutDashboard },
]

// Collapsible so the sidebar stays short; the section of the open page starts expanded
const sections: AdminSidebarSection[] = [
  {
    title: 'Users & Access',
    icon: UsersRound,
    items: [
      { title: 'Accounts', to: { name: 'accounts' }, icon: ShieldUser, activeFor: ['account-new', 'account-details'] },
      { title: 'Directory', to: { name: 'directory' }, icon: BookOpenCheck, activeFor: ['directory-details'] },
      { title: 'Privacy Requests', to: { name: 'privacy-requests' }, icon: ShieldCheck },
    ],
  },
  {
    title: 'Reference Data',
    icon: Database,
    items: [
      { title: 'Geographic Data', to: { name: 'geographic-data' }, icon: MapIcon, activeFor: ['geographic-data-details'] },
      { title: 'Document Templates', to: { name: 'document-templates' }, icon: FileText },
      { title: 'Skill List', to: { name: 'admin-skill-list' }, icon: ListChecks },
    ],
  },
  {
    title: 'API',
    icon: Code,
    items: [
      { title: 'Documentation', to: { name: 'admin-api-docs' }, icon: BookOpen, activeFor: ['admin-api-docs-resource'] },
      { title: 'API Keys', to: { name: 'admin-api-keys' }, icon: KeyRound, activeFor: ['admin-api-new', 'admin-api-key'] },
    ],
  },
]

const standaloneItems: AdminSidebarItem[] = [{ title: 'Companies', to: { name: 'company' }, icon: Building2, activeFor: ['admin-company-review'] }]

/** The profile menu's Account link (PesoAccount.vue) */
const accountRoute: RouteLocationRaw = { name: 'admin-account' }

export function useAdminSidebar() {
  const route = useRoute()
  const { state, isMobile, setOpenMobile } = useSidebar()
  const { displayName, userInitials, userEmail, isVerified, isLoading, handleSignOut } = useAuth()
  const { profileMedia } = storeToRefs(useAuthStore())

  const avatarUrl = computed<string | null>(() => {
    const latest = profileMedia.value[0]
    return latest?.path ? mediaService.getPublicUrl(latest.path) : null
  })

  function isActive(item: AdminSidebarItem) {
    const name = String(route.name ?? '')
    return name === item.to.name || (item.activeFor ?? []).includes(name)
  }

  /** True when the open page is one of the section's */
  const isSectionActive = (section: AdminSidebarSection) => section.items.some(isActive)

  /** Closes the mobile sheet after a link is picked; the desktop sidebar stays as it is */
  function collapseSidebar() {
    if (isMobile.value) setOpenMobile(false)
  }

  return {
    generalItems,
    sections,
    standaloneItems,
    accountRoute,
    avatarUrl,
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
