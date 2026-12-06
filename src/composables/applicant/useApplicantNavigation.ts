import { computed, onMounted, ref } from 'vue'
import type { Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { useColorMode } from '@vueuse/core'
import { Bell, Mail, Phone, Search, Settings, ShieldCheck, Star, UserRoundCog } from '@lucide/vue'
import { useAuth } from '@/composables/common/useAuth'
import { useAuthStore } from '@/stores/common/auth'
import { useProfileMedia } from '@/composables/applicant/useProfileMedia'

export interface ApplicantNavChild {
  title: string
  /** Omitted when the page doesn't exist yet; the item renders disabled as "Coming soon" */
  to?: RouteLocationRaw & { name: string }
}

/** Account-menu link; always points at a route */
export interface ApplicantMenuLink {
  title: string
  to: RouteLocationRaw & { name: string }
  icon: Component
}

export interface ApplicantNavItem {
  title: string
  to?: RouteLocationRaw & { name: string }
  children?: ApplicantNavChild[]
}

// Mirrors the public landing nav (useLandingNavigation.ts), plus My Activities.
// About links open in-app copies of the public pages so the user stays in the applicant layout;
// Announcements has no applicant page yet and points at Home
const navItems: ApplicantNavItem[] = [
  { title: 'Home', to: { name: 'home' } },
  {
    title: 'About',
    children: [
      { title: 'What is PESO?', to: { name: 'applicant-what-is-peso' } },
      { title: 'Organizational Structure', to: { name: 'applicant-org-structure' } },
    ],
  },
  { title: 'Announcements', to: { name: 'home' } },
  {
    title: 'Opportunities',
    children: [
      { title: 'Vacancies', to: { name: 'vacancies' } },
      { title: 'Job Fairs', to: { name: 'applicant-job-fairs' } },
      { title: 'Companies', to: { name: 'company' } },
    ],
  },
  {
    title: 'PESO Programs',
    children: [
      { title: 'Fly Now Pay Later Program', to: { name: 'fnplp-application' } },
      // No application form yet: opens the PESO Programs section on Home
      { title: 'Skills Training', to: { name: 'spes-application', hash: '#programs' } },
      { title: 'TUPAD', to: { name: 'tupad-application' } },
      { title: 'SPES', to: { name: 'spes-application' } },
      { title: 'GIP', to: { name: 'gip-application' } },
    ],
  },
  {
    title: 'My Activities',
    children: [
      { title: 'Application Tracker', to: { name: 'application' } },
    ],
  },
]

// Until the NSRP record is complete the router guard only allows the complete-profile page, so Home is the only item
const incompleteNavItems: ApplicantNavItem[] = [{ title: 'Home', to: { name: 'complete-profile' } }]

// Same items in the shape GoeyNav.vue renders (desktop nav)
const toGooeyNavItems = (items: ApplicantNavItem[]) =>
  items.map(item => ({
    label: item.title,
    to: item.to,
    children: item.children?.map(child => ({ label: child.title, to: child.to })),
  }))

// Support and settings pages don't exist yet; they point at Home for now
const supportItems: ApplicantMenuLink[] = [
  { title: 'Help Center & FAQ', to: { name: 'home' }, icon: Search },
  { title: 'Submit a Ticket', to: { name: 'home' }, icon: Mail },
  { title: 'Live Chat', to: { name: 'home' }, icon: Phone },
  { title: 'Feedbacks', to: { name: 'home' }, icon: Star },
]
const settingsItems: ApplicantMenuLink[] = [
  { title: 'Profile Settings', to: { name: 'home' }, icon: UserRoundCog },
  { title: 'Account Security', to: { name: 'home' }, icon: Settings },
  { title: 'Notification Preferences', to: { name: 'home' }, icon: Bell },
  { title: 'Privacy & My Data', to: { name: 'privacy-center' }, icon: ShieldCheck },
]

/** State and actions for the applicant top navigation (ApplicantHeader.vue). */
export function useApplicantNavigation() {
  const route = useRoute()
  const mode = useColorMode()
  const mobileOpen = ref(false)

  const { displayName, userInitials, userEmail, isVerified, isLoading, handleSignOut, profileUsername } = useAuth()
  const { createAvatarSource, profileMedia } = useProfileMedia()
  const { avatarSrc } = createAvatarSource(displayName, profileMedia)

  const authStore = useAuthStore()

  const isDark = computed(() => mode.value === 'dark')

  const visibleNavItems = computed(() => (authStore.isApplicantProfileComplete ? navItems : incompleteNavItems))
  const gooeyNavItems = computed(() => toGooeyNavItems(visibleNavItems.value))

  const accountRoute = computed<RouteLocationRaw>(() =>
    profileUsername.value ? { name: 'profile', params: { username: profileUsername.value } } : { name: 'home' }
  )

  // Computed once per route change instead of re-scanning every nav item on each render
  const activeTitles = computed(() => {
    const name = route.name
    return new Set(
      visibleNavItems.value
        .filter(item => (item.to ? item.to.name === name : item.children?.some(child => child.to?.name === name)))
        .map(item => item.title)
    )
  })

  // -1 on pages outside the main nav (notifications, profile) so GoeyNav hides its pill
  const activeNavIndex = computed(() => visibleNavItems.value.findIndex(item => activeTitles.value.has(item.title)))

  function isActive(item: ApplicantNavItem) {
    return activeTitles.value.has(item.title)
  }

  function isCurrentRoute(link: ApplicantNavChild) {
    return !!link.to && route.name === link.to.name
  }

  function toggleTheme() {
    mode.value = isDark.value ? 'light' : 'dark'
  }

  function closeMobileMenu() {
    mobileOpen.value = false
  }

  return {
    navItems: visibleNavItems,
    gooeyNavItems,
    activeNavIndex,
    supportItems,
    settingsItems,
    mobileOpen,
    isDark,
    displayName,
    userInitials,
    userEmail,
    isVerified,
    isLoading,
    avatarSrc,
    accountRoute,
    isActive,
    isCurrentRoute,
    toggleTheme,
    closeMobileMenu,
    handleSignOut,
  }
}

/**
 * Applicant pages are lazy-loaded, so the first visit to each one waits on a chunk download.
 * Warm those chunks once the browser is idle so navigation feels instant.
 * Skipped when the user has Data Saver on.
 */
export function usePrefetchApplicantPages() {
  const router = useRouter()

  function prefetchApplicantPages() {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (connection?.saveData) return

    for (const record of router.getRoutes()) {
      if (!record.path.startsWith('/app/')) continue
      const loader = record.components?.default
      if (typeof loader !== 'function') continue
      try {
        const result = (loader as () => unknown)()
        if (result instanceof Promise) result.catch(() => {})
      } catch {
        // not a lazy loader; nothing to prefetch
      }
    }
  }

  onMounted(() => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(prefetchApplicantPages, { timeout: 4000 })
    else setTimeout(prefetchApplicantPages, 2000)
  })
}
