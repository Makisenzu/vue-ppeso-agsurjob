import type { User } from '@supabase/supabase-js'
import { authService } from '@/services/common/authService'
import { signupService } from '@/services/common/signupService'
import { buildApplicantInsert, buildProfileInsert, normalizeSignupValues } from '@/helpers/common/signupHelper'
import type { PendingSignup, SignupFormValues, SignupRole } from '@/types/common/signup'

export const toPendingSignup = (role: SignupRole, values: SignupFormValues): PendingSignup => {
  const { password: _password, confirm_password: _confirmPassword, ...details } = values
  return { role, values: details }
}

export const pendingSignupService = {
  /** Saves the sign-up form's profile (and NSRP record), then clears the copy kept in the account's metadata */
  async save(userId: string, { role, values }: PendingSignup): Promise<void> {
    const details = normalizeSignupValues(values)
    const savedRole: SignupRole = role === 'company_owner' ? 'company_owner' : 'applicant'
    await signupService.insertProfile(buildProfileInsert(details, userId, savedRole))
    // A company owner's company and NSRP Form 2 are filled after signing in (employer complete-profile page)
    if (savedRole === 'applicant' && !(await authService.fetchApplicantByProfileId(userId))) {
      await signupService.insertApplicant(buildApplicantInsert(details, userId))
    }
    await signupService.clearPendingSignup().catch((error) => console.error('Clearing the sign-up copy failed:', error))
  },

  /** First login after confirming the email: finishes the sign-up that was waiting for it */
  async finish(user: User): Promise<void> {
    const pending = user.user_metadata?.signup as PendingSignup | null | undefined
    if (pending?.values) await this.save(user.id, pending)
  },
}
