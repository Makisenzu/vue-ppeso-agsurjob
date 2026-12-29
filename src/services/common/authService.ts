import { supabase } from "@/lib/supabaseClient"
import { companyAccessService } from '@/services/employer/companyAccessService'
import type { SignInWithPasswordCredentials } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'
import { LEGACY_APPLICANT_REQUIREMENT_TYPES } from '@/helpers/applicant/applicantRequirementTypes'
import { establishmentService } from '@/services/common/establishmentService'
import type { CompanyEstablishmentSummary } from '@/types/employer/employerCompletion'

export type ProfileRow = Database['core']['Tables']['profiles']['Row']
export type ProfileInsert = Database['core']['Tables']['profiles']['Insert']
export type ApplicantRow = Database['applicants']['Tables']['applicants']['Row']
export type ApplicantInsert = Database['applicants']['Tables']['applicants']['Insert']
export type EmployerRow = Database['employers']['Tables']['companies']['Row']
export type EmployerInsert = Database['employers']['Tables']['companies']['Insert']
export type ApplicantExperienceRow = Database['applicants']['Tables']['applicant_experiences']['Row']
export type ApplicantSkillRow = Database['applicants']['Tables']['applicant_skills']['Row']
export type ApplicantRequirementRow = Database['applicants']['Tables']['applicant_requirements']['Row']
export type ApplicantRequirementMediaRow = Database['applicants']['Tables']['applicant_requirement_media']['Row']
export type ProfileMediaRow = Database['core']['Tables']['profile_media']['Row']
export type RequirementTemplateRow = Database['public']['Tables']['requirement_templates']['Row']

export type ProfileSummary = Pick<
  ProfileRow,
  | 'id'
  | 'firstname'
  | 'middlename'
  | 'lastname'
  | 'birthdate'
  | 'contact_number'
  | 'gender'
  | 'status'
  | 'is_pwd'
  | 'is_4ps'
  | 'role'
  | 'username'
  | 'region'
  | 'province'
  | 'geographic'
  | 'barangay'
>

export interface UserBundleData {
  profile: ProfileSummary | null
  applicant: ApplicantRow | null
  employer: EmployerRow | null
  /** The owner's NSRP Form 2; null until registered (company owners only) */
  establishment: CompanyEstablishmentSummary | null
  experiences: ApplicantExperienceRow[]
  skills: ApplicantSkillRow[]
  requirements: ApplicantRequirementRow[]
  requirementMedia: ApplicantRequirementMediaRow[]
  profileMedia: ProfileMediaRow[]
}

export const INACTIVE_ACCOUNT_MESSAGE = 'Your account is inactive. Please contact the PESO office to reactivate it.'
/** Supabase Auth refuses banned logins: only members removed from their company are banned (migration 083) */
export const REMOVED_MEMBER_MESSAGE = 'You were removed from your company. Ask the owner to invite you again.'

/** Supabase refuses the login until the address is confirmed (only while "Confirm email" is on) */
export const EMAIL_NOT_CONFIRMED_CODE = 'email_not_confirmed'
export const EMAIL_NOT_CONFIRMED_MESSAGE = 'Confirm your email first, using the link we sent you.'

/** Where a link in an email comes back to; each must be in Supabase → Authentication → Redirect URLs */
const appUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}${path}`, window.location.origin).href
export const emailConfirmedUrl = () => appUrl('login')

export const DELETED_ACCOUNT_MESSAGE = 'This account no longer exists.'
/** /login?error=… after a deleted account was signed out */
export const ACCOUNT_DELETED_CODE = 'account_deleted'

/** Accounts set to 'inactive' (Admin → User Accounts) may not sign in */
export const isInactiveProfile = (profile: Pick<ProfileRow, 'status'> | null | undefined) => profile?.status === 'inactive'

export const authService = {
  async login(credentials: SignInWithPasswordCredentials) {
    const { data, error } = await supabase.auth.signInWithPassword(credentials)
    if (error?.code === 'user_banned') throw new Error(REMOVED_MEMBER_MESSAGE)
    if (error) throw error

    // Supabase Auth doesn't know the account status, so check it right after sign-in and
    // end the session again for inactive accounts
    const profile = await this.fetchProfileIfExists(data.user.id)
    if (isInactiveProfile(profile)) {
      await supabase.auth.signOut()
      throw new Error(profile?.role === 'company_member' ? REMOVED_MEMBER_MESSAGE : INACTIVE_ACCOUNT_MESSAGE)
    }
    return data
  },

  /** Emails a link to /reset-password. Supabase answers the same whether or not the account exists. */
  async sendPasswordReset(email: string, captcha: { captchaToken?: string } = {}) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl('reset-password'), ...captcha })
    if (error) throw error
  },

  /** Sets the signed-in account's password and signs it out everywhere else */
  async changePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error?.code === 'same_password') throw new Error('Use a password different from your old one.')
    if (error) throw error
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' })
    if (signOutError) console.error('Signing out the other sessions failed:', signOutError)
  },

  async resendConfirmation(email: string, captcha: { captchaToken?: string } = {}) {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: emailConfirmedUrl(), ...captcha },
    })
    if (error) throw error
  },

  async logout() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  },

  /**
   * Asks Supabase Auth whether the saved session still has an account behind it: its token stays valid for up to an
   * hour after the account is deleted. Anything unclear (offline, server error) counts as active.
   */
  async checkSession(): Promise<'active' | 'deleted' | 'ended'> {
    const { error } = await supabase.auth.getUser()
    if (error?.code === 'user_not_found') return 'deleted'
    return error?.name === 'AuthSessionMissingError' ? 'ended' : 'active'
  },

  /** Drops the session saved in this browser only */
  async forgetSession() {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw error
  },

  async fetchProfile(userId: string): Promise<ProfileSummary> {
    const { data, error } = await supabase
      .schema('core')
      .from('profiles')
      .select('id, firstname, middlename, lastname, birthdate, contact_number, gender, status, is_pwd, is_4ps, role, username, region, province, geographic, barangay')
      .eq('id', userId)
      .single()

    if (data) {
      return data
    } else {
      throw new Error(error?.message || 'Failed to fetch profile')
    }
  },

  /**
   * Like fetchProfile, but returns null when the row doesn't exist yet. Right after signUp(),
   * Supabase fires SIGNED_IN before the signup flow has inserted core.profiles.
   */
  async fetchProfileIfExists(userId: string): Promise<ProfileSummary | null> {
    const { data, error } = await supabase
      .schema('core')
      .from('profiles')
      .select('id, firstname, middlename, lastname, birthdate, contact_number, gender, status, is_pwd, is_4ps, role, username, region, province, geographic, barangay')
      .eq('id', userId)
      .maybeSingle()

    if (error) throw new Error(error.message || 'Failed to fetch profile')
    return data
  },

  async fetchApplicantByProfileId(profileId: string): Promise<ApplicantRow | null> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('applicants')
      .select('*')
      .eq('profile_id', profileId)
      .maybeSingle()

    if (error) {
      throw new Error(error.message || 'Failed to fetch applicant data')
    }

    return data
  },

  async fetchEmployerByProfileId(profileId: string): Promise<EmployerRow | null> {
    const { data, error } = await supabase
      .schema('employers')
      .from('companies')
      .select('*')
      .eq('profile_id', profileId)
      .maybeSingle()

    if (error) {
      throw new Error(error.message || 'Failed to fetch employer data')
    }

    return data
  },

  /** A company member's company, through their active membership (migration 081) */
  async fetchMemberCompany(profileId: string): Promise<EmployerRow | null> {
    const companyId = await companyAccessService.fetchMemberCompanyId(profileId)
    if (!companyId) return null

    const { data, error } = await supabase.schema('employers').from('companies').select('*').eq('id', companyId).maybeSingle()
    if (error) {
      throw new Error(error.message || 'Failed to fetch employer data')
    }
    return data
  },

  async fetchUserBundle(userId: string): Promise<UserBundleData> {
    const profile = await this.fetchProfileIfExists(userId)
    if (!profile) {
      return {
        profile: null,
        applicant: null,
        employer: null,
        establishment: null,
        experiences: [],
        skills: [],
        requirements: [],
        requirementMedia: [],
        profileMedia: [],
      }
    }

    // Only applicants have these rows: staff and companies skip four requests at every sign-in
    const isApplicant = profile.role === 'applicant'
    const none = Promise.resolve({ data: [], error: null })
    const [applicantResult, employerResult, experiencesResult, skillsResult, requirementsResult, requirementMediaResult, profileMediaResult] =
      await Promise.all([
        isApplicant ? this.fetchApplicantByProfileId(userId) : Promise.resolve(null),
        profile.role === 'company_owner'
          ? this.fetchEmployerByProfileId(userId)
          : profile.role === 'company_member'
            ? this.fetchMemberCompany(userId)
            : Promise.resolve(null),
        isApplicant ? supabase.schema('applicants').from('applicant_experiences').select('*').eq('profile_id', userId) : none,
        isApplicant ? supabase.schema('applicants').from('applicant_skills').select('*').eq('profile_id', userId) : none,
        isApplicant ? supabase.schema('applicants').from('applicant_requirements').select('*').eq('profile_id', userId) : none,
        isApplicant ? supabase.schema('applicants').from('applicant_requirement_media').select('*').eq('profiles_id', userId) : none,
        supabase.schema('core').from('profile_media').select('*').eq('profile_id', userId).order('created_at', { ascending: false }),
      ])

    const establishment =
      profile.role === 'company_owner' && employerResult
        ? await establishmentService.fetchCompanyEstablishment(employerResult.id)
        : null

    if (experiencesResult.error) {
      throw new Error(experiencesResult.error.message || 'Failed to fetch applicant experiences')
    }

    if (skillsResult.error) {
      throw new Error(skillsResult.error.message || 'Failed to fetch applicant skills')
    }

    if (requirementsResult.error) {
      throw new Error(requirementsResult.error.message || 'Failed to fetch applicant requirements')
    }

    if (requirementMediaResult.error) {
      throw new Error(requirementMediaResult.error.message || 'Failed to fetch applicant requirement media')
    }

    if (profileMediaResult.error) {
      throw new Error(profileMediaResult.error.message || 'Failed to fetch profile media')
    }

    return {
      profile,
      applicant: applicantResult,
      employer: employerResult,
      establishment,
      experiences: experiencesResult.data ?? [],
      skills: skillsResult.data ?? [],
      requirements: requirementsResult.data ?? [],
      requirementMedia: requirementMediaResult.data ?? [],
      profileMedia: profileMediaResult.data ?? [],
    }
  },

  async fetchSubmittedRequirements(profileId: string): Promise<ApplicantRequirementRow[]> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('applicant_requirements')
      .select('*')
      .eq('profile_id', profileId)
    if (error) {
      throw new Error(error.message || 'Failed to fetch submitted requirements')
    }
    return data || []
  },

  async loadVerificationTemplates(): Promise<RequirementTemplateRow[]> {
    const { data, error } = await supabase
      .schema('public')
      .from('requirement_templates')
      .select('*')
      .in('requirement_type', LEGACY_APPLICANT_REQUIREMENT_TYPES)
    if (error) {
      throw new Error(error.message || 'Failed to fetch requirement templates')
    }
    return data || []
  },
}