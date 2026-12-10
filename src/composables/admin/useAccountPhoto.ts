import { computed, useTemplateRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserAccountsStore } from '@/stores/admin/userAccountsStore'
import { useMunicipalityLogo } from '@/composables/common/useMunicipalityLogo'

/**
 * Profile picture of the account open in Authorized Accounts. A Municipal PESO without its own
 * picture shows its town's logo; admin can upload a picture over it, or remove it to go back.
 */
export function useAccountPhoto() {
  const store = useUserAccountsStore()
  const { selectedProfile, isSavingPhoto } = storeToRefs(store)

  const isMunicipalPeso = computed(() => selectedProfile.value?.role === 'municipal_peso')
  const { logoUrl: townLogoUrl } = useMunicipalityLogo(() =>
    isMunicipalPeso.value ? selectedProfile.value?.geographic : null
  )

  const uploadedPhotoUrl = computed(() => selectedProfile.value?.avatarUrl ?? null)
  const shownPhotoUrl = computed(() => uploadedPhotoUrl.value ?? townLogoUrl.value)

  const photoCaption = computed(() => {
    if (uploadedPhotoUrl.value) return 'Uploaded picture'
    if (townLogoUrl.value) return `Town logo of ${selectedProfile.value?.geographic} (default)`
    if (isMunicipalPeso.value) return 'No town logo yet: set one in Site Contents → Municipality logos'
    return 'No picture: initials are shown'
  })

  const removeLabel = computed(() => (isMunicipalPeso.value ? 'Use town logo' : 'Remove picture'))

  // The page's hidden <input type="file" ref="accountPhotoInput">
  const photoInput = useTemplateRef<HTMLInputElement>('accountPhotoInput')
  const choosePhoto = () => photoInput.value?.click()

  const onPhotoChosen = async (event: Event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (file && selectedProfile.value) await store.setAccountPhoto(selectedProfile.value.id, file)
  }

  const removePhoto = async () => {
    if (selectedProfile.value) await store.clearAccountPhoto(selectedProfile.value.id)
  }

  return {
    shownPhotoUrl,
    uploadedPhotoUrl,
    photoCaption,
    removeLabel,
    isSavingPhoto,
    choosePhoto,
    onPhotoChosen,
    removePhoto,
  }
}
