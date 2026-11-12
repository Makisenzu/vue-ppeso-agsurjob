/** esmdd.municipal_peso_dashboard() (migration 125): the signed-in Municipal PESO's town in numbers */
export interface MunicipalDashboard {
  /** NULL when the account has no town yet */
  municipality: string | null
  jobseekers?: { total: number; thisMonth: number; unemployed: number; employed: number; pwd: number; fourPs: number }
  vacancies?: { open: number; slots: number; total: number }
  companies?: { verified: number; pending: number; total: number }
  endorsements?: { pending: number; accepted: number; returned: number }
  topSkills?: { name: string; count: number; category: string }[]
}
