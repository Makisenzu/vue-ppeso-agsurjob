import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core'
import type { AccordionGalleryItem } from '@/components/AccordionGallery.vue'
import { useSimpleMode } from '@/composables/common/useSimpleMode'
import { useSiteContentStore } from '@/stores/common/siteContentStore'
import { LANDING_PROGRAMS } from '@/types/common/siteContent'

// Transparent 1x1 GIF for programs PESO hasn't given a photo yet: the galleries need an image,
// and this leaves their dark card showing
const NO_PHOTO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

/** "PESO Programs" section under the about section: a centered heading over a gallery of the programs. */
export function useLandingPrograms() {
  const store = useSiteContentStore()
  const { programImages } = storeToRefs(store)

  // Photos are set by Provincial PESO in Site Contents (system.landing_program_cards, migration 049)
  const programs = computed<AccordionGalleryItem[]>(() =>
    LANDING_PROGRAMS.map((program) => ({
      image: programImages.value[program.key] ?? NO_PHOTO,
      label: program.label,
      description: program.description,
      alt: program.name,
    })),
  )

  // Phones get a swipeable card stack (DepthCarousel); the accordion's panels are too narrow there
  const breakpoints = useBreakpoints(breakpointsTailwind)
  const isPhone = breakpoints.smaller('sm')

  // The section spans the whole screen, so the panels get taller with it to keep the photos' proportions
  const isWide = breakpoints.greaterOrEqual('2xl')
  const galleryHeight = computed(() => (isWide.value ? 600 : 460))

  // Weak devices get flat cards that open at once: tilting and resizing them in every frame is the slowest
  // part of the page
  const isSimple = useSimpleMode()
  const galleryTilt = isSimple ? 0 : 8
  const galleryDuration = isSimple ? 0 : 0.6
  const carouselTilt = isSimple ? 0 : 22

  // DepthCarousel has no labels, so the front card's program is captioned under the stack
  const activeIndex = ref(0)
  const activeProgram = computed(() => LANDING_PROGRAMS[activeIndex.value])
  const onCarouselChange = (index: number) => {
    activeIndex.value = index
  }

  onMounted(() => {
    void store.loadProgramCards()
  })

  return {
    title: 'PESO Programs',
    programs,
    isPhone,
    galleryHeight,
    galleryTilt,
    galleryDuration,
    carouselTilt,
    activeProgram,
    onCarouselChange,
  }
}
