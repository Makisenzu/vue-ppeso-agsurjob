import type { Component } from 'vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { FileBarChart, GraduationCap, LayoutDashboard, Send, Tags, UsersRound } from '@lucide/vue'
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
}

const generalItems: MunicipalPesoSidebarItem[] = [
  { title: 'Dashboard', to: { name: 'municipal-peso-dashboard' }, icon: LayoutDashboard },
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
    collapseSidebar,
    handleSignOut,
  }
}
