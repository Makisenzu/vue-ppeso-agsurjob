import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { DirectoryLocation, DirectoryPageQuery, DirectoryProfileRow, SubmittedDocument } from '@/types/admin/systemDirectory'
import { systemDirectoryService } from '@/services/admin/systemDirectoryService'
import { useToastAlert } from '@/composables/common/useToastAlert'

const DEFAULT_DIRECTORY_QUERY: DirectoryPageQuery = {
  search: '',
  region: '',
  province: '',
  geographic: '',
  barangay: '',
  status: '',
  hasDocuments: null,
  sort: 'created_at',
  desc: true,
  pageIndex: 0,
  pageSize: 10,
}

export const useSystemDirectoryStore = defineStore('systemDirectory', () => {
  const toastAlert = useToastAlert()

  // Only the page on screen; totalCount (all accounts matching the filters) comes from the database
  const records = shallowRef<DirectoryProfileRow[]>([])
  const totalCount = ref<number>(0)
  // Places the directory's accounts are in, for the location filters
  const locations = shallowRef<DirectoryLocation[]>([])
  const isLoading = ref<boolean>(false)
  const isSubmitting = ref<boolean>(false)
  const errorMessage = ref<string | null>(null)

  const selectedRecord = shallowRef<DirectoryProfileRow | null>(null)
  const isDetailsOpen = ref<boolean>(false)
  const isEditStatusOpen = ref<boolean>(false)
  const isEditDocStatusOpen = ref<boolean>(false)
  const selectedDocument = ref<SubmittedDocument | null>(null)

  let lastQuery: DirectoryPageQuery = { ...DEFAULT_DIRECTORY_QUERY }
  // Incremented per fetch so a slow response for an old page/filter can't overwrite a newer one
  let fetchSequence = 0

  /** Loads one page of the directory (the last query again when none is given). silent: no loading row. */
  const fetchRecords = async (query: DirectoryPageQuery = lastQuery, silent = false) => {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    errorMessage.value = null
    if (!silent) isLoading.value = true

    try {
      const page = await systemDirectoryService.fetchDirectoryPage(lastQuery)
      if (sequence !== fetchSequence) return
      records.value = page.rows
      totalCount.value = page.total
    } catch (err: any) {
      if (sequence !== fetchSequence) return
      const msg = err.message || 'Failed to load system directory records.'
      errorMessage.value = msg
      toastAlert.error('Error Loading Directory', msg)
    } finally {
      if (sequence === fetchSequence) isLoading.value = false
    }
  }

  const fetchLocations = async () => {
    try {
      locations.value = await systemDirectoryService.fetchDirectoryLocations()
    } catch (err: any) {
      console.warn('[systemDirectoryStore] Failed to load directory locations:', err)
    }
  }

  const refreshRecords = async () => {
    await fetchRecords(lastQuery)
    if (!errorMessage.value) toastAlert.success('Data Refreshed', 'Directory records have been refreshed.')
  }

  /** One account by id: from the page on screen, else read on its own (details page opened by URL) */
  const loadRecordById = async (profileId: string): Promise<DirectoryProfileRow | null> => {
    const onPage = records.value.find((record) => record.id === profileId)
    if (onPage) return onPage
    isLoading.value = true
    try {
      return await systemDirectoryService.fetchDirectoryRecordById(profileId)
    } catch (err: any) {
      toastAlert.error('Error Loading Directory', err.message || 'Failed to load the directory record.')
      return null
    } finally {
      isLoading.value = false
    }
  }

  const openRecordDetails = (record: DirectoryProfileRow) => {
    selectedRecord.value = record
    isDetailsOpen.value = true
  }

  const closeRecordDetails = () => {
    isDetailsOpen.value = false
  }

  const openEditStatusModal = (record: DirectoryProfileRow) => {
    selectedRecord.value = record
    isEditStatusOpen.value = true
  }

  const closeEditStatusModal = () => {
    isEditStatusOpen.value = false
  }

  const updateAccountStatus = async (profileId: string, newStatus: string, remarks?: string | null) => {
    isSubmitting.value = true
    errorMessage.value = null
    try {
      const updated = await systemDirectoryService.updateAccountStatus(profileId, newStatus, remarks)

      // 1. Immutable array update for TanStack Table
      const target = records.value.find((item) => item.id === profileId)
      if (target) {
        target.status = updated.status
        target.updated_at = updated.updated_at
        records.value = [...records.value]
      }

      // 2. Keep open details modal synchronized
      if (selectedRecord.value?.id === profileId) {
        selectedRecord.value.status = updated.status
        selectedRecord.value.updated_at = updated.updated_at
      }

      closeEditStatusModal()
      toastAlert.success('Account Status Updated', `Status changed to ${newStatus}.`)
    } catch (err: any) {
      const msg = err.message || 'Failed to update account status.'
      errorMessage.value = msg
      toastAlert.error('Update Failed', msg)
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const copyId = (id: string) => {
    navigator.clipboard.writeText(id)
    toastAlert.info('Copied to Clipboard', 'User ID copied to clipboard.')
  }

  const openEditDocumentStatusModal = (record: DirectoryProfileRow, document: SubmittedDocument) => {
    selectedRecord.value = record
    selectedDocument.value = document
    isEditDocStatusOpen.value = true
  }

  const closeEditDocumentStatusModal = () => {
    isEditDocStatusOpen.value = false
    selectedDocument.value = null
  }

  const updateDocumentStatus = async (
    profileId: string,
    documentId: number,
    newStatus: string,
    isApplicantDoc: boolean,
    remarks?: string | null
  ) => {
    isSubmitting.value = true
    errorMessage.value = null
    try {
      await systemDirectoryService.updateDocumentStatus(documentId, newStatus, isApplicantDoc, remarks)

      // 1. Deep-update main records array (Triggers main table re-render)
      records.value = records.value.map((record) => {
        if (record.id !== profileId) return record

        const updatedDocs = (record.documents || []).map((doc) => {
          if (doc.id === documentId) {
            return { ...doc, status: newStatus }
          }
          return doc
        })

        return {
          ...record,
          documents: updatedDocs,
        }
      })

      // 2. Synchronize active selectedRecord (Triggers Details Modal re-render)
      if (selectedRecord.value && selectedRecord.value.id === profileId) {
        const updatedSelectedDocs = (selectedRecord.value.documents || []).map((doc) => {
          if (doc.id === documentId) {
            return { ...doc, status: newStatus }
          }
          return doc
        })

        selectedRecord.value = {
          ...selectedRecord.value,
          documents: updatedSelectedDocs,
        }
      }

      // 3. Synchronize active selectedDocument
      if (selectedDocument.value && selectedDocument.value.id === documentId) {
        selectedDocument.value = {
          ...selectedDocument.value,
          status: newStatus,
        }
      }

      // 4. Refetch the page in background to ensure all calculated statuses (e.g. account profile status or company verification status) are synced with DB
      void fetchRecords(lastQuery, true)

      closeEditDocumentStatusModal()
      toastAlert.success('Document Status Updated', `File status changed to ${newStatus}.`)
    } catch (err: any) {
      const msg = err.message || 'Failed to update document status.'
      errorMessage.value = msg
      toastAlert.error('Update Failed', msg)
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  const viewSubmittedFile = (doc: SubmittedDocument) => {
    return systemDirectoryService.viewSubmittedFile(doc)
  }

  const downloadSubmittedFile = (doc: SubmittedDocument) => {
    return systemDirectoryService.downloadSubmittedFile(doc)
  }

  return {
    records,
    totalCount,
    locations,
    fetchLocations,
    loadRecordById,
    isLoading,
    isSubmitting,
    errorMessage,
    selectedRecord,
    isDetailsOpen,
    isEditStatusOpen,
    isEditDocStatusOpen,
    selectedDocument,
    fetchRecords,
    refreshRecords,
    openRecordDetails,
    closeRecordDetails,
    openEditStatusModal,
    closeEditStatusModal,
    updateAccountStatus,
    openEditDocumentStatusModal,
    closeEditDocumentStatusModal,
    updateDocumentStatus,
    copyId,
    viewSubmittedFile,
    downloadSubmittedFile,
  }
})