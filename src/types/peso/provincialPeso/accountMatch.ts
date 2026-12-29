/** Two records that may be one person: one with an online account, one an office registered (applicants.account_matches, migration 201) */
export interface AccountMatch {
  online_id: string
  record_id: string
  /** The name on the other record, not the one being viewed */
  other_name: string
  date_of_birth: string
  /** "San Francisco PESO" */
  registered_by: string
  account_verified: boolean
}
