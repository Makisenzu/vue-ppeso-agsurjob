import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabaseClient'
import { authService, isInactiveProfile, type UserBundleData } from '@/services/common/authService'
import type { User, Session } from '@supabase/supabase-js'
import { isApplicantRecordComplete } from '@/helpers/applicant/applicantCompletionHelper'
import { isEmployerRecordComplete } from '@/helpers/employer/employerCompletionHelper'
import type { CompanyEstablishmentSummary } from '@/types/employer/employerCompletion'
import { clearUserScopedCache } from '@/helpers/common/persistentCache'
import { privacyService } from '@/services/common/privacyService'
import { hasAcceptedPrivacyNotice as hasAcceptedNotice } from '@/helpers/common/privacyHelper'
import type { PrivacyStatus } from '@/types/common/privacy'

import type {
  ProfileSummary,
  ApplicantRow,
  EmployerRow,
  ApplicantExperienceRow,
  ApplicantSkillRow,
  ApplicantRequirementRow,
  ApplicantRequirementMediaRow,
  ProfileMediaRow
} from '@/services/common/authService'

export const useAuthStore = defineStore('auth', () => {

  // ─── Session State ───
  const user = ref<User | null>(null)
  const session = ref<Session | null>(null)
  const profile = ref<ProfileSummary | null>(null)
  const applicantProfile = ref<ApplicantRow | null>(null)
  const employerProfile = ref<EmployerRow | null>(null)
  const employerEstablishment = ref<CompanyEstablishmentSummary | null>(null)
  const applicantExperiences = ref<ApplicantExperienceRow[]>([])
  const applicantSkills = ref<ApplicantSkillRow[]>([])
  const applicantRequirements = ref<ApplicantRequirementRow[]>([])
  const applicantRequirementMedia = ref<ApplicantRequirementMediaRow[]>([])
  const profileMedia = ref<ProfileMediaRow[]>([])
  const userBundle = ref<UserBundleData | null>(null)
  /** Consent to the current Privacy Notice (migration 073); null when it couldn't be loaded */
  const privacyStatus = ref<PrivacyStatus | null>(null)
  const isHydrating = ref(false)
  const isInitialized = ref(false)
  const isAuthListenerBound = ref(false)
  const isAccountInactive = ref(false)
  /** The account behind the saved session was deleted; the session has been ended */
  const isAccountDeleted = ref(false)
  /** Signed in, but core.profiles has no row for the account (false when the lookup failed) */
  const hasNoProfile = ref(false)
  const hasPendingSignupFailed = ref(false)
  /**
   * Set while the user signs out. A full page load to the login page follows, which discards every store, so
   * the profile shown in the shell (name, verified badge) is left as is until then instead of flashing the
   * signed-out fallbacks ("User", "Pending").
   */
  const isSigningOut = ref(false)

  // ─── Computed ───
  const isAuthenticated = computed(() => !!session.value)

  /** The email was just confirmed: the profile from the sign-up form is still to be saved (init) */
  const hasPendingSignup = computed(
    () => isAuthenticated.value && hasNoProfile.value && !!user.value?.user_metadata?.signup && !hasPendingSignupFailed.value,
  )

  /**
   * The sign-up form still has to be filled in (router guard): signed in with Google for the first time, or the
   * details of a confirmed sign-up couldn't be saved (a username taken meanwhile)
   */
  const needsSignup = computed(
    () =>
      isAuthenticated.value &&
      hasNoProfile.value &&
      (hasPendingSignupFailed.value || !!user.value?.app_metadata?.providers?.includes('google')),
  )

  const userEmail = computed(() => user.value?.email || '')
  
  const userRole = computed(() => profile.value?.role || null)
  const username = computed(() => profile.value?.username || '')

  const displayName = computed(() => {
    if (!profile.value) return 'User'
    const first = profile.value.firstname || ''
    const middle = profile.value.middlename ? `${profile.value.middlename.charAt(0)}.` : ''
    const last = profile.value.lastname || ''
    return [first, middle, last].filter(Boolean).join(' ') || 'User'
  })

  const userInitials = computed(() => {
    const first = profile.value?.firstname?.charAt(0)?.toUpperCase() || ''
    const last = profile.value?.lastname?.charAt(0)?.toUpperCase() || ''
    return `${first}${last}` || 'U'
  })

  const isVerified = computed(() => profile.value?.status === 'approved')

  /** Applicants must finish their NSRP record before using the portal (enforced by the router guard). */
  const isApplicantProfileComplete = computed(() => isApplicantRecordComplete(applicantProfile.value))

  /** Company owners must register their establishment (NSRP Form 2) before using the portal (router guard). */
  const isEmployerProfileComplete = computed(() =>
    isEmployerRecordComplete(employerProfile.value, employerEstablishment.value)
  )

  /** Every account accepts the current Privacy Notice before using the portal (enforced by the router guard). */
  const hasAcceptedPrivacyNotice = computed(() => hasAcceptedNotice(privacyStatus.value))

  function setPrivacyStatus(status: PrivacyStatus | null) {
    privacyStatus.value = status
  }

  function setApplicantProfile(row: ApplicantRow | null) {
    applicantProfile.value = row
    if (userBundle.value) userBundle.value = { ...userBundle.value, applicant: row }
  }

  async function fetchProfile(userId: string) {
    try {
      const data = await authService.fetchProfile(userId)
      profile.value = data
    } catch (error) {
      console.error('fetchProfile error:', error)
      profile.value = null
    }
  }

  async function hydrateUserData(userId: string, force = false) {
    const isAlreadyHydratedForUser = profile.value?.id === userId && userBundle.value?.profile?.id === userId
    if (!force && isAlreadyHydratedForUser) return

    isHydrating.value = true

    try {
      // A failed consent lookup must not sign the user out: it leaves the status unknown (never blocks)
      const [data, privacy] = await Promise.all([
        authService.fetchUserBundle(userId),
        privacyService.fetchMyPrivacyStatus().catch((error) => {
          console.error('Privacy status error:', error)
          return null
        }),
      ])
      privacyStatus.value = privacy
      userBundle.value = data
      profile.value = data.profile
      hasNoProfile.value = !data.profile
      applicantProfile.value = data.applicant
      employerProfile.value = data.employer
      employerEstablishment.value = data.establishment
      applicantExperiences.value = data.experiences
      applicantSkills.value = data.skills
      applicantRequirements.value = data.requirements
      applicantRequirementMedia.value = data.requirementMedia
      profileMedia.value = data.profileMedia
    } catch (error) {
      console.error('hydrateUserData error:', error)
      profile.value = null
      hasNoProfile.value = false
      applicantProfile.value = null
      employerProfile.value = null
      employerEstablishment.value = null
      applicantExperiences.value = []
      applicantSkills.value = []
      applicantRequirements.value = []
      applicantRequirementMedia.value = []
      profileMedia.value = []
      userBundle.value = null
      privacyStatus.value = null
    } finally {
      isHydrating.value = false
    }
  }

  function clearSessionData() {
    profile.value = null
    hasNoProfile.value = false
    hasPendingSignupFailed.value = false
    applicantProfile.value = null
    employerProfile.value = null
    employerEstablishment.value = null
    applicantExperiences.value = []
    applicantSkills.value = []
    applicantRequirements.value = []
    applicantRequirementMedia.value = []
    profileMedia.value = []
    userBundle.value = null
    privacyStatus.value = null
    clearUserScopedCache()
  }

  function beginSignOut() {
    isSigningOut.value = true
  }

  /** A sign-out failed: the session is still there, so the store behaves normally again */
  function cancelSignOut() {
    isSigningOut.value = false
  }

  async function syncSessionData(currentSession: Session | null, forceHydrate = false) {
    // Signing out: only the cached user data goes now; the page load to the login page drops the rest
    if (isSigningOut.value && !currentSession) {
      clearUserScopedCache()
      return
    }

    session.value = currentSession
    user.value = currentSession?.user ?? null

    if (!currentSession?.user) {
      isAccountInactive.value = false
      clearSessionData()
      return
    }

    isAccountDeleted.value = false
    await hydrateUserData(currentSession.user.id, forceHydrate)

    // Inactive accounts are treated as signed out. The Supabase session itself is ended by init()
    // or the login flow: calling signOut from inside onAuthStateChange can deadlock the auth client
    isAccountInactive.value = isInactiveProfile(profile.value)
    if (isAccountInactive.value) {
      session.value = null
      user.value = null
      clearSessionData()
    }
  }

  /** Ends the session when its account was deleted (or it was signed out elsewhere); true if it did */
  async function endSessionIfGone(): Promise<boolean> {
    if (!session.value || isSigningOut.value) return false
    const status = await authService.checkSession().catch(() => 'active' as const)
    if (status === 'active') return false

    await authService.forgetSession().catch(error => console.error('Ending the session failed:', error))
    session.value = null
    user.value = null
    clearSessionData()
    isAccountDeleted.value = status === 'deleted'
    return true
  }

  async function init(forceHydrate = false) {
    if (isInitialized.value && !forceHydrate) {
      return
    }

    const { data: { session: currentSession } } = await supabase.auth.getSession()
    await syncSessionData(currentSession, forceHydrate)
    // An account deactivated while signed in loses its session on the next page load
    if (isAccountInactive.value) {
      await authService.logout().catch(error => console.error('Inactive account sign-out failed:', error))
    }

    if (hasPendingSignup.value && user.value) {
      const pendingUser = user.value
      try {
        const { pendingSignupService } = await import('@/services/common/pendingSignupService')
        await pendingSignupService.finish(pendingUser)
        await hydrateUserData(pendingUser.id, true)
      } catch (error) {
        console.error('Finishing the sign-up failed:', error)
        hasPendingSignupFailed.value = true
      }
    }

    // Signed in without a profile: a deleted account, or a new one that hasn't finished signing up
    if (!profile.value) await endSessionIfGone()

    if (isAuthListenerBound.value) {
      isInitialized.value = true
      return
    }

    // Listen for auth state changes (login/logout/user update)
    // Ignore TOKEN_REFRESHED (fires on tab re-focus) and INITIAL_SESSION
    // to prevent unnecessary re-renders when alt-tabbing.
    supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
        // Silently update the session token without re-hydrating user data
        if (isAccountInactive.value) return
        session.value = newSession
        user.value = newSession?.user ?? null
        return
      }

      const shouldForceHydrate = event === 'SIGNED_IN'
      await syncSessionData(newSession, shouldForceHydrate)
    })

    isAuthListenerBound.value = true
    isInitialized.value = true
  }

  return { 
    // State
    user,
    session,
    profile,
    applicantProfile,
    employerProfile,
    employerEstablishment,
    applicantExperiences,
    applicantSkills,
    applicantRequirements,
    applicantRequirementMedia,
    profileMedia,
    userBundle,
    privacyStatus,
    isHydrating,
    isInitialized,
    isAccountInactive,
    isAccountDeleted,
    isSigningOut,
    // Computed
    isAuthenticated,
    hasPendingSignup,
    needsSignup,
    userEmail,
    userRole,
    username,
    displayName,
    userInitials,
    isVerified,
    isApplicantProfileComplete,
    isEmployerProfileComplete,
    hasAcceptedPrivacyNotice,
    // Actions
    init,
    endSessionIfGone,
    setApplicantProfile,
    setPrivacyStatus,
    fetchProfile,
    hydrateUserData,
    clearSessionData,
    beginSignOut,
    cancelSignOut,
  }

})