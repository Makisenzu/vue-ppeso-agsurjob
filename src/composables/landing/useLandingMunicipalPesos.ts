import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import agsurSeal from '@/assets/images/agsur.png'
import type { LogoItem } from '@/components/LogoLoop.vue'
import { useSiteContentStore } from '@/stores/common/siteContentStore'
import { LANDING_MUNICIPALITIES } from '@/types/common/siteContent'

export interface LandingMunicipalPeso {
  key: string
  /** "City of Bayugan" / "Bunawan" */
  name: string
  logo: string
  /** Empty when the province seal stands in, so it reads as decoration */
  logoAlt: string
  isCity: boolean
}

/**
 * "Municipal PESOs" section of the What is PESO? page: the PESO of each of the province's 13 municipalities
 * and 1 city, with the LGU logos set in Site Contents → Municipality logos (migration 050). An LGU without
 * a logo shows the province seal, like the landing page's municipalities section. They scroll by in a
 * LogoLoop; each item is drawn by the section's own slot, which looks its office up by the logo's title.
 */
export function useLandingMunicipalPesos() {
  const store = useSiteContentStore()
  const { municipalityLogos, isMunicipalityLogosLoaded } = storeToRefs(store)

  const offices = computed<LandingMunicipalPeso[]>(() =>
    LANDING_MUNICIPALITIES.map((municipality) => {
      const logo = municipalityLogos.value[municipality.key]
      const name = municipality.isCity ? `City of ${municipality.name}` : municipality.name
      return {
        key: municipality.key,
        name,
        logo: logo ?? agsurSeal,
        logoAlt: logo ? `${name} logo` : '',
        isCity: municipality.isCity,
      }
    }),
  )

  // LogoLoop items: the title (the LGU name) is also the key back to its office
  const loopLogos = computed<LogoItem[]>(() =>
    offices.value.map((office) => ({ src: office.logo, alt: office.logoAlt, title: office.name })),
  )
  const officesByName = computed(() => new Map(offices.value.map((office) => [office.name, office])))
  const officeFor = (item: LogoItem) => officesByName.value.get(item.title ?? '') ?? null

  onMounted(() => {
    void store.loadMunicipalityLogos()
  })

  return {
    title: 'Municipal PESOs',
    description: "Wherever you are in Agusan del Sur, there's a PESO for you.",
    offices,
    loopLogos,
    officeFor,
    isLoading: computed(() => !isMunicipalityLogosLoaded.value),
  }
}
