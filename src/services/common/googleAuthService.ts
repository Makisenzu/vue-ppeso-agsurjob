import { supabase } from '@/lib/supabaseClient'
import { REMOVED_MEMBER_MESSAGE } from '@/services/common/authService'

export interface GoogleName {
  firstName: string
  lastName: string
}

/** Message for the error code Supabase sends back to /login: a Google sign-in, or an email's confirmation link */
export const googleSignInErrorMessage = (code: string) => {
  if (code === 'user_banned') return REMOVED_MEMBER_MESSAGE
  if (code === 'otp_expired') return 'That link has expired or was already used. Try logging in.'
  return 'Google sign-in was not completed. Please try again.'
}

export const googleAuthService = {
  /**
   * Leaves for Google and comes back to /login, where the router guard takes over: an existing account goes to its
   * dashboard, a new one to /signup. An account with the same confirmed email is the same account (Supabase links them).
   */
  async signIn(): Promise<void> {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: new URL(`${import.meta.env.BASE_URL}login`, window.location.origin).href,
        // Shared computers: always ask which Google account
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) throw error
  },

  /**
   * First and last name as Google keeps them. Supabase only passes on the full name, and splitting "Juan Miguel
   * Dela Cruz" is a guess, so Google is asked with the person's own token. Null when it can't tell (token expired).
   */
  async fetchName(providerToken: string | null | undefined): Promise<GoogleName | null> {
    if (!providerToken) return null
    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${providerToken}` },
      })
      if (!response.ok) return null
      const info = (await response.json()) as { given_name?: string; family_name?: string }
      return { firstName: info.given_name?.trim() ?? '', lastName: info.family_name?.trim() ?? '' }
    } catch {
      return null
    }
  },
}
