import { computed, onMounted, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { pesoReferralService } from '@/services/peso/pesoReferralService'
import { isSamePlace } from '@/helpers/peso/pesoScopeHelper'
import { PROVINCIAL_OFFICE, type ReferralTarget } from '@/helpers/peso/pesoReferralHelper'

interface ReferralTargetsInput {
  homeTown: MaybeRefOrGetter<string | null | undefined>
  /** Provincial PESO handles online sign-ups until it refers them (migration 200) */
  signedUpOnline?: MaybeRefOrGetter<boolean>
  /** This office can handle the program itself, so it is a choice too */
  includeOwn?: boolean
}

/**
 * The offices that can handle a jobseeker's program, the usual one first. A Municipal PESO chooses between itself,
 * the town they live in and Provincial PESO; Provincial PESO can refer them to the town they live in.
 */
export function useReferralTargets({ homeTown, signedUpOnline = false, includeOwn = false }: ReferralTargetsInput) {
  const { isMunicipal, municipality } = usePesoScope()

  const towns = ref<string[]>([])
  onMounted(async () => {
    try {
      towns.value = await pesoReferralService.fetchReferralTowns()
    } catch (error: unknown) {
      // The other choices stay available
      console.error('[useReferralTargets] load failed:', error)
    }
  })

  const options = computed(() => {
    const home = towns.value.find((town) => isSamePlace(town, toValue(homeTown)))
    const homeOption = home ? [{ value: 'home' as ReferralTarget, label: `${home} PESO` }] : []
    if (!isMunicipal.value) return homeOption

    const provincial = { value: 'provincial' as ReferralTarget, label: PROVINCIAL_OFFICE }
    if (toValue(signedUpOnline)) return [provincial]
    return [
      ...(includeOwn ? [{ value: 'own' as ReferralTarget, label: `${municipality.value} PESO` }] : []),
      ...(isSamePlace(home, municipality.value) ? [] : homeOption),
      provincial,
    ]
  })
  const target = ref<ReferralTarget>('provincial')
  watch(options, ([first]) => (target.value = first?.value ?? 'provincial'), { immediate: true })

  /** A Municipal PESO's jobseeker from another town: staff may refer them */
  const livesElsewhere = computed(() => {
    const home = toValue(homeTown)
    return isMunicipal.value && !!home && !isSamePlace(home, municipality.value)
  })

  return { livesElsewhere, options, target }
}
