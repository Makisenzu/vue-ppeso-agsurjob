import { useRouter } from 'vue-router'
import { useWellnessServiceForm } from '@/composables/peso/provincialPeso/useWellnessServiceForm'

/** The Add Wellness Service page: a blank form; Save opens the new service's page */
export function useWellnessServiceCreate() {
  const router = useRouter()
  const { form, isSaving, startCreate, submit } = useWellnessServiceForm()

  startCreate()

  const backTo = { name: 'provincial-peso-wellness-services' } as const
  const goBack = () => router.push(backTo)

  const save = () => submit((id) => void router.replace({ name: 'provincial-peso-wellness-service-details', params: { id } }))

  return { form, backTo, isSaving, goBack, save }
}
