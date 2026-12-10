import type { Component } from 'vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { Bell, FileBarChart, GraduationCap, LayoutDashboard, Send, Tags, UsersRound } from '@lucide/vue'
import { useSidebar } from '@/components/ui/sidebar'
import { useAuth } from '@/composables/common/useAuth'
import { usePesoScope } from '@/composables/peso/usePesoScope'

export interface MunicipalPesoSidebarItem {
  title: string
  to: RouteLocationRaw & { name: string }
  icon: Component
  /** Route names (besides `to`) that keep the item highlighted */
  activeFor?: string[]
}

const generalItems: MunicipalPesoSidebarItem[] = [
  { title: 'Dashboard', to: { name: 'municipal-peso-dashboard' }, icon: LayoutDashboard },
  { title: 'Notifications', to: { name: 'municipal-peso-notifications' }, icon: Bell },
  { title: 'Reports', to: { name: 'municipal-peso-reports' }, icon: FileBarChart },
]

const registryItems: MunicipalPesoSidebarItem[] = [
  {
    title: 'Jobseekers',
    to: { name: 'municipal-peso-entry' },
    icon: UsersRound,
    activeFor: ['municipal-peso-entry-new', 'municipal-peso-entry-details'],
  },
  { title: 'Skill Tagging', to: { name: 'municipal-peso-skills-repository' }, icon: Tags },
  { title: 'Recommended Trainings', to: { name: 'municipal-peso-training-recommendations' }, icon: GraduationCap },
]

const coordinationItems: MunicipalPesoSidebarItem[] = [
  { title: 'Endorsements', to: { name: 'municipal-peso-endorsements' }, icon: Send },
]

export function useMunicipalPesoSidebar() {
  const route = useRoute()
  const { state, isMobile, setOpenMobile } = useSidebar()
  const { displayName, userInitials, userEmail, isVerified, isLoading, handleSignOut } = useAuth()
  const { municipality } = usePesoScope()

  function isActive(item: MunicipalPesoSidebarItem) {
    const name = String(route.name ?? '')
    return name === item.to.name || (item.activeFor ?? []).includes(name)
  }

  /** Closes the mobile sheet after a link is picked; the desktop sidebar stays as it is */
  function collapseSidebar() {
    if (isMobile.value) setOpenMobile(false)
  }

  return {
    generalItems,
    registryItems,
    coordinationItems,
    townLabel: computed(() => (municipality.value ? `${municipality.value} PESO` : 'Municipal PESO')),
    state,
    isMobile,
    displayName,
    userInitials,
    userEmail,
    isVerified,
    isLoading,
    isActive,
    collapseSidebar,
    handleSignOut,
  }
}
