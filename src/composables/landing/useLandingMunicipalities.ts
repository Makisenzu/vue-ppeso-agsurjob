import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core'
import type { InfiniteSpiralItem } from '@/components/InfiniteSpiral.vue'
import agsurSeal from '@/assets/images/agsur-medium.webp'
import { useSimpleMode } from '@/composables/common/useSimpleMode'
import { useSiteContentStore } from '@/stores/common/siteContentStore'
import { LANDING_MUNICIPALITIES } from '@/types/common/siteContent'

/** "13 Municipalities and 1 City" section under the programs: text on the left, the LGU logos on the right. */
export function useLandingMunicipalities() {
  const store = useSiteContentStore()
  const { municipalityLogos, isMunicipalityLogosLoaded } = storeToRefs(store)

  // Logos are set by Provincial PESO in Site Contents (system.landing_municipality_logos, migration 050);
  // an LGU without one shows the province seal, so there are always all 14
  const logoItems = computed(() =>
    LANDING_MUNICIPALITIES.map((municipality) => {
      const logo = municipalityLogos.value[municipality.key]
      return {
        key: municipality.key,
        src: logo ?? agsurSeal,
        alt: logo ? `${municipality.name} logo` : '',
        label: municipality.isCity ? `City of ${municipality.name}` : municipality.name,
      }
    }),
  )

  const spiralItems = computed<InfiniteSpiralItem[]>(() =>
    logoItems.value.map(({ key, src, alt, label }) => ({ id: key, src, alt, label })),
  )

  const breakpoints = useBreakpoints(breakpointsTailwind)

  // The section spans the whole screen, so the spiral grows with its column on wide ones
  const isWide = breakpoints.greaterOrEqual('2xl')
  const spiral = computed(() =>
    isWide.value
      ? { cardSize: 150, radius: 290, verticalSpacing: 76 }
      : { cardSize: 110, radius: 170, verticalSpacing: 60 },
  )

  // Weak devices get a still spiral; the list beside it carries every name
  const spiralSpeed = useSimpleMode() ? 0 : 0.45

  // Phones get a plain swipeable row instead of the spiral
  const isPhone = breakpoints.smaller('sm')

  onMounted(() => {
    void store.loadMunicipalityLogos()
  })

  return {
    titleLead: '13 Municipalities',
    titleAccent: 'and 1 City',
    description: 'Serving job seekers and employers in every town of Agusan del Sur.',
    municipalities: LANDING_MUNICIPALITIES,
    spiralItems,
    spiral,
    isPhone,
    logoItems,
    isMunicipalityLogosLoaded,
    spiralSpeed,
  }
}
