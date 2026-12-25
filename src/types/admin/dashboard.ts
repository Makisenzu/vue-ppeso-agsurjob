export interface DashboardBar {
  label: string
  value: number
}

export interface AdminDashboardCounts {
  accounts: number
  pendingAccounts: number
  companies: number
  openPrivacyRequests: number
  byRole: DashboardBar[]
}
