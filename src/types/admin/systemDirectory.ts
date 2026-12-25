import type { Database } from '@/types/database.types'

export type DirectoryCategory = 'applicant' | 'company'

export type CompanyRow = Database['employers']['Tables']['companies']['Row']
export type ApplicantRow = Database['applicants']['Tables']['applicants']['Row']

export interface SubmittedDocument {
  id: number
  name: string
  filename: string | null
  mime_type: string | null
  size: number | null
  path: string | null
  publicUrl: string | null
  status: string | null
  remarks: string | null
  created_at: string | null
}

export type DirectoryProfileRow = Database['core']['Tables']['profiles']['Row'] & {
  email?: string | null
  avatarUrl?: string | null
  category: DirectoryCategory
  companyDetails?: CompanyRow | null
  applicantDetails?: ApplicantRow | null
  documents: SubmittedDocument[]
  documentCount: number
  hasDocuments: boolean
}

/** The Directory list's filters; 'all' = not filtered. sort is "column:asc|desc" */
export interface DirectoryListFilters {
  search: string
  region: string
  province: string
  geographic: string
  barangay: string
  /** 'all' | 'yes' | 'no' */
  files: string
  status: string
  sort: string
}

/** What System Directory asks the database for (core.admin_directory_page, migration 162) */
export interface DirectoryPageQuery {
  search: string
  region: string
  province: string
  geographic: string
  barangay: string
  status: string
  /** null = either */
  hasDocuments: boolean | null
  sort: 'firstname' | 'created_at'
  desc: boolean
  pageIndex: number
  pageSize: number
}

/** A row of core.admin_directory_page */
export interface DirectoryPageDbRow {
  profile: Database['core']['Tables']['profiles']['Row']
  email: string | null
  total_count: number | string
}

/** A place directory accounts are in (core.admin_directory_locations) */
export interface DirectoryLocation {
  region: string | null
  province: string | null
  geographic: string | null
  barangay: string | null
}
