import type { Database } from '@/types/database.types'

export type ProfileRow = Database['core']['Tables']['profiles']['Row'] & {
  email?: string | null
  avatarUrl?: string | null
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

/** An account that already exists for the PESO office being added (core.admin_find_peso_account, migration 186) */
export interface PesoAccountConflict {
  /** 'town': the town has a Municipal PESO account; 'email': the email is in use */
  conflict: 'town' | 'email'
  /** Null when the email signed up but has no profile */
  profile_id: string | null
  account_name: string | null
}

/** The Accounts list's filters; 'all' = not filtered. sort is "column:asc|desc" */
export interface AccountListFilters {
  search: string
  role: string
  status: string
  sort: string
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
