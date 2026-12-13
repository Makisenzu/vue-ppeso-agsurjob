import type { Database } from '@/types/database.types'

export type ProfileRow = Database['core']['Tables']['profiles']['Row'] & {
  email?: string | null
  avatarUrl?: string | null
  barangayLpiiTag?: Database['public']['Enums']['lpii_type'] | null
}

export interface CreateAccountPayload {
  email: string
  /** Turnstile token (useCaptcha): Supabase asks for one on every sign-up once CAPTCHA is on */
  captchaToken?: string
  password: string
  firstname: string
  lastname: string
  middlename?: string
  username: string
  role: Database['core']['Enums']['user_role']
  contact_number?: string
  gender?: Database['core']['Enums']['gender_type']
  birthdate?: string
  region?: string
  province?: string
  geographic?: string
  barangay?: string
  is_pwd?: boolean
  is_4ps?: boolean
}

export interface UserAccountState {
  profiles: ProfileRow[]
  isLoading: boolean
  isSubmitting: boolean
  errorMessage: string | null
  selectedProfile: ProfileRow | null
  isDetailsOpen: boolean
  isAddAccountOpen: boolean
  isEditStatusOpen: boolean
}

/** What Admin › Accounts asks the database for (core.admin_list_accounts, migration 161) */
export interface AccountPageQuery {
  search: string
  role: string
  status: string
  sort: 'firstname' | 'email' | 'username' | 'created_at'
  desc: boolean
  pageIndex: number
  pageSize: number
}

/** A row of core.admin_list_accounts */
export interface AccountPageRow {
  profile: Database['core']['Tables']['profiles']['Row']
  email: string | null
  avatar_path: string | null
  total_count: number | string
}

/** An account shown on the Geographic map's marker for its town */
export interface ProfileLocationSample {
  id: string
  firstname: string | null
  middlename: string | null
  lastname: string | null
  username: string | null
  role: string | null
  avatarUrl: string | null
}

/** Accounts at one region / province / town / barangay (core.admin_profile_locations, migration 161) */
export interface ProfileLocationRow {
  region: string | null
  province: string | null
  geographic: string | null
  barangay: string | null
  total: number
  barangayLpiiTag: Database['public']['Enums']['lpii_type'] | null
  samples: ProfileLocationSample[]
}

/** A row of core.admin_profile_locations as the database returns it */
export interface ProfileLocationDbRow {
  region: string | null
  province: string | null
  geographic: string | null
  barangay: string | null
  total: number | string
  samples: Array<Omit<ProfileLocationSample, 'avatarUrl'> & { avatar_path: string | null }> | null
}
