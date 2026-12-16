import { ref } from 'vue'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'
import { apiKeyService } from '@/services/admin/apiKeyService'
import { scopeCatalog } from '@/helpers/admin/apiKeyHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import { toSafeErrorMessage } from '@/helpers/common/safeErrorMessage'

/** Downloads one key's API documentation as an HTML file to send to the partner system. */
export function useApiDocsDownload() {
  const toastAlert = useToastAlert()
  const catalogStore = useApiCatalogStore()
  const isDownloading = ref(false)

  async function downloadDocs(keyId: string): Promise<void> {
    if (!keyId || isDownloading.value) return
    isDownloading.value = true
    try {
      const [result, exporter] = await Promise.all([
        apiKeyService.fetchKey(keyId),
        import('@/helpers/admin/apiDocsExport'),
        catalogStore.fetchCatalog(),
      ])
      if (!result) throw new Error('This key no longer exists.')
      const scoped = scopeCatalog(catalogStore.resources, result.permissions)
      if (!scoped.length) {
        toastAlert.error('Nothing to document', 'This key has no endpoints yet. Grant some first.')
        return
      }
      const html = exporter.buildApiDocsHtml({
        keyName: result.key.name,
        generatedOn: formatDisplayDate(new Date().toISOString()),
        scoped,
      })
      exporter.downloadApiDocsHtml(html, result.key.name)
    } catch (error) {
      toastAlert.error('Docs not downloaded', toSafeErrorMessage(error instanceof Error ? error.message : ''))
    } finally {
      isDownloading.value = false
    }
  }

  return { isDownloading, downloadDocs }
}
