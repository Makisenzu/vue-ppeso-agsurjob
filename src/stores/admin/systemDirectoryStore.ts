import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { DirectoryListFilters, DirectoryLocation, DirectoryPageQuery, DirectoryProfileRow, SubmittedDocument } from '@/types/admin/systemDirectory'
import { DIRECTORY_FILTER_DEFAULTS } from '@/helpers/admin/systemDirectoryHelper'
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
  const isEditDocStatusOpen = ref<boolean>(false)
  const selectedDocument = ref<SubmittedDocument | null>(null)

  // Kept here so coming back from a record's page shows the same list
  const filters = ref<DirectoryListFilters>({ ...DIRECTORY_FILTER_DEFAULTS })
  const page = ref(1)

  let lastQuery: DirectoryPageQuery = { ...DEFAULT_DIRECTORY_QUERY }
  // Incremented per fetch so a slow response for an old page/filter can't overwrite a newer one
  let fetchSequence = 0
  let selectSequence = 0

  /** Loads one page of the directory (the last query again when none is given). silent: no loading row. */
  const fetchRecords = async (query: DirectoryPageQuery = lastQuery, silent = false) => {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    errorMessage.value = null
    if (!silent) isLoading.value = true

    try {
      const result = await systemDirectoryService.fetchDirectoryPage(lastQuery)
      if (sequence !== fetchSequence) return
      records.value = result.rows
      totalCount.value = result.total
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
  const loadRecordById = async (profileId: string): Promise<void> => {
    const sequence = ++selectSequence
    selectedRecord.value = records.value.find((record) => record.id === profileId) ?? null
    if (selectedRecord.value) return
    try {
      const record = await systemDirectoryService.fetchDirectoryRecordById(profileId)
      if (sequence === selectSequence) selectedRecord.value = record
    } catch (err: any) {
      toastAlert.error('Error Loading Directory', err.message || 'Failed to load the directory record.')
    }
  }

  /** Re-reads the open record: approving a document can change its account and company status */
  const reloadSelectedRecord = async () => {
    const id = selectedRecord.value?.id
    if (!id) return
    try {
      const record = await systemDirectoryService.fetchDirectoryRecordById(id)
      if (record && selectedRecord.value?.id === id) selectedRecord.value = record
    } catch (err) {
      console.warn('[systemDirectoryStore] Failed to re-read the open record:', err)
    }
  }

  const updateAccountStatus = async (profileId: string, newStatus: string, remarks?: string | null) => {
    isSubmitting.value = true
    errorMessage.value = null
    try {
      const updated = await systemDirectoryService.updateAccountStatus(profileId, newStatus, remarks)

      // 1. Immutable array update for TanStack Table
      const changes = { status: updated.status, updated_at: updated.updated_at }
      records.value = records.value.map((item) => (item.id === profileId ? { ...item, ...changes } : item))

      // 2. Keep the open details page in step (a shallowRef only reacts to a new object)
      if (selectedRecord.value?.id === profileId) {
        selectedRecord.value = { ...selectedRecord.value, ...changes }
      }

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

  const openEditDocumentStatus = (document: SubmittedDocument) => {
    selectedDocument.value = document
    isEditDocStatusOpen.value = true
  }

  const closeEditDocumentStatus = () => {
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

      // 2. Synchronize active selectedRecord (re-renders the details page)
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

      // 4. Re-read the open record in the background to ensure all calculated statuses (e.g. account profile status or company verification status) are synced with DB
      void reloadSelectedRecord()

      closeEditDocumentStatus()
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
    isEditDocStatusOpen,
    filters,
    page,
    selectedDocument,
    fetchRecords,
    refreshRecords,
    updateAccountStatus,
    openEditDocumentStatus,
    closeEditDocumentStatus,
    updateDocumentStatus,
    copyId,
    viewSubmittedFile,
    downloadSubmittedFile,
  }
})