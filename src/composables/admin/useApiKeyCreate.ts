import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { apiKeyService } from '@/services/admin/apiKeyService'
import { toSafeErrorMessage } from '@/helpers/common/safeErrorMessage'
import { toPermissionList } from '@/helpers/admin/apiKeyHelper'
import { useApiCatalogStore } from '@/stores/admin/apiCatalogStore'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : '')

const todayIso = () => {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Admin → API → New key. The full key comes back once and is shown until the admin leaves the page. */
export function useApiKeyCreate() {
  const router = useRouter()
  const toastAlert = useToastAlert()

  const catalogStore = useApiCatalogStore()
  const { resources: catalog, isLoading: isLoadingCatalog } = storeToRefs(catalogStore)
  const isSaving = ref(false)

  const name = ref('')
  /** yyyy-MM-dd; the key stops working at the end of that day */
  const expiresOn = ref<string | null>(null)
  const permissions = ref<string[]>([])
  const nameError = ref('')

  const createdKey = ref<{ id: string; apiKey: string } | null>(null)
  const isCopied = ref(false)

  const minExpiry = todayIso()
  const hasPersonalData = computed(() => {
    const personal = new Set(
      catalog.value.filter((resource) => resource.has_personal_data).map((resource) => `${resource.schema_name}.${resource.table_name}`)
    )
    return permissions.value.some((key) => personal.has(key.split(':')[0]))
  })

  function setPermissions(value: string[]) {
    permissions.value = value
  }

  async function submit() {
    if (!name.value.trim()) {
      nameError.value = 'Name the system that will use this key.'
      return
    }
    nameError.value = ''
    isSaving.value = true
    try {
      const expiresAt = expiresOn.value ? new Date(`${expiresOn.value}T23:59:59`).toISOString() : null
      createdKey.value = await apiKeyService.createKey(name.value, expiresAt, toPermissionList(permissions.value))
      toastAlert.success('API key created', 'Copy it now: it will not be shown again.')
    } catch (error) {
      toastAlert.error('API key not created', toSafeErrorMessage(messageOf(error)))
    } finally {
      isSaving.value = false
    }
  }

  async function copyKey() {
    if (!createdKey.value) return
    try {
      await navigator.clipboard.writeText(createdKey.value.apiKey)
      isCopied.value = true
      setTimeout(() => (isCopied.value = false), 2000)
    } catch {
      toastAlert.error('Copy failed', 'Select the key and copy it by hand.')
    }
  }

  function openCreatedKey() {
    if (createdKey.value) void router.push({ name: 'admin-api-key', params: { id: createdKey.value.id } })
  }

  onMounted(() => {
    void catalogStore.fetchCatalog()
  })

  return {
    catalog,
    isLoadingCatalog,
    isSaving,
    name,
    nameError,
    expiresOn,
    minExpiry,
    permissions,
    hasPersonalData,
    createdKey,
    isCopied,
    setPermissions,
    submit,
    copyKey,
    openCreatedKey,
  }
}
