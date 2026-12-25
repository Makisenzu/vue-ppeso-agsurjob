import type { DirectoryListFilters } from '@/types/admin/systemDirectory'
import { formatDisplayDate, formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'

export const DIRECTORY_FILTER_DEFAULTS: DirectoryListFilters = {
  search: '',
  region: 'all',
  province: 'all',
  geographic: 'all',
  barangay: 'all',
  files: 'all',
  status: 'all',
  sort: 'created_at:desc',
}

export const formatDate = (dateString: string | null | undefined): string => {
  return formatDisplayDate(dateString, dateString || 'N/A')
}

export const formatDateTime = (dateString: string | null | undefined): string => {
  return formatDisplayDateTime(dateString, dateString || 'Never')
}

export const formatFileSize = (bytes: number | null | undefined): string => {
  if (!bytes || bytes === 0) return 'Unknown size'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

export const getStatusBadgeClass = (status: string | null | undefined): string => {
  switch (status) {
    case 'active':
    case 'approved':
    case 'verified':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800'
    case 'pending':
    case 'unverified':
    case 'submitted':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-800'
    case 'rejected':
    case 'inactive':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-800'
    default:
      return ''
  }
}
