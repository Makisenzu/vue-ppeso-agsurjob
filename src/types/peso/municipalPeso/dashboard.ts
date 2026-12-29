/** esmdd.municipal_peso_dashboard() (migration 125): the signed-in Municipal PESO's town in numbers */
export interface MunicipalDashboard {
  /** NULL when the account has no town yet */
  municipality: string | null
  jobseekers?: { total: number; thisMonth: number; unemployed: number; employed: number; pwd: number; fourPs: number }
  vacancies?: { open: number; slots: number; total: number }
  companies?: { verified: number; pending: number; total: number }
  /** Referrals sent to this town (198) */
  endorsements?: { pending: number; accepted: number; returned: number }
  topSkills?: { name: string; count: number; category: string }[]
}

/** Which line the registrations graph shows */
export type RegistrationStatus = 'employed' | 'unemployed'

/** One barangay of the dashboard's registrations line graph */
export interface BarangayRegistrationPoint {
  /** The barangay, or "Other towns" for jobseekers served from elsewhere */
  area: string
  employed: number
  unemployed: number
  registered: number
  /** The same counts as shown in the tooltip */
  employedText: string
  unemployedText: string
  registeredText: string
}
