import { computed, onMounted, onUnmounted, ref, shallowRef, watch, type ComponentPublicInstance } from 'vue'
import { storeToRefs } from 'pinia'
import { useElementVisibility, useIntervalFn, usePreferredReducedMotion, useTimeoutFn } from '@vueuse/core'
import type { CarouselApi } from '@/components/ui/carousel'
import { useSiteContentStore } from '@/stores/common/siteContentStore'
import { useAuthStore } from '@/stores/common/auth'
import { isAccountAction } from '@/helpers/common/siteContentHelper'
import type { LandingHeroSlide } from '@/types/common/siteContent'

// Office name set under the carousel: revealed word by word on load, then the
// words fold into their initials, P-E-S-O, and each initial unfolds its word in place on hover / focus / tap
const OFFICE_NAME = 'Public Employment Service Office'
// How long the full name holds before folding into PESO
const OFFICE_NAME_HOLD_MS = 1000

// Non-breaking space: a plain one would collapse at the edge of the folding span
const NBSP = String.fromCharCode(160)

export type OfficeNamePhase = 'reveal' | 'full' | 'merged'

// Built-in slides, shown until PESO publishes hero_carousel rows in system.site_contents (or when
// loading them fails). Program facts come from the PESO requirements list. They have no photo, so
// they render on the plain band.
const FALLBACK_SLIDES: LandingHeroSlide[] = [
  {
    id: 'agsurjobs',
    eyebrow: 'PESO Agusan del Sur',
    title: 'Find work close to home in Agusan del Sur',
    description: 'Browse vacancies from local employers, apply online, and track every application in one place.',
    backgroundImage: null,
    backgroundType: 'image',
    imageAlt: '',
    hasText: true,
    primary: { label: 'Create an account', to: { name: 'signup' } },
    secondary: { label: 'See vacancies', href: '#jobs' },
  },
  {
    id: 'spes',
    eyebrow: 'Special Program for Employment of Students',
    title: 'Earn during your school break with SPES',
    description: 'For students aged 15 to 30 who live in Agusan del Sur and come from low-income families.',
    backgroundImage: null,
    backgroundType: 'image',
    imageAlt: '',
    hasText: true,
    primary: { label: 'Apply for SPES', to: { name: 'signup' } },
    secondary: { label: 'View requirements', href: '#program-spes' },
  },
  {
    id: 'gip',
    eyebrow: 'Government Internship Program',
    title: 'Start your career in public service through GIP',
    description: 'Open to 18 to 30 year olds who finished at least high school or a tech-voc course.',
    backgroundImage: null,
    backgroundType: 'image',
    imageAlt: '',
    hasText: true,
    primary: { label: 'Apply for GIP', to: { name: 'signup' } },
    secondary: { label: 'View requirements', href: '#program-gip' },
  },
  {
    id: 'fnplp',
    eyebrow: 'OFW Fly Now Pay Later Plan',
    title: 'Fly now and pay later for your overseas job',
    description: 'Financing for OFWs with an employment contract and working visa, backed by two co-makers.',
    backgroundImage: null,
    backgroundType: 'image',
    imageAlt: '',
    hasText: true,
    primary: { label: 'Apply for FNPLP', to: { name: 'signup' } },
    secondary: { label: 'View requirements', href: '#program-fly-now-pay-later' },
  },
]

const AUTOPLAY_DELAY = 6000

export function useLandingHero() {
  const store = useSiteContentStore()
  const { heroSlides, isHeroLoaded } = storeToRefs(store)

  // The carousel mounts once loading settles, so it never swaps slides under the visitor
  const isLoading = computed(() => !isHeroLoaded.value)
  const authStore = useAuthStore()
  // Signed-in users (the applicant home) don't get Log in / Sign up buttons
  const slides = computed(() => {
    const source = heroSlides.value.length ? heroSlides.value : FALLBACK_SLIDES
    if (!authStore.isAuthenticated) return source
    return source.map(slide => ({
      ...slide,
      primary: isAccountAction(slide.primary) ? undefined : slide.primary,
      secondary: isAccountAction(slide.secondary) ? undefined : slide.secondary,
    }))
  })
  const hasMultipleSlides = computed(() => slides.value.length > 1)
  // A single slide can't be dragged or looped: Embla would otherwise still let it be pulled sideways
  const carouselOpts = computed(() => ({ loop: hasMultipleSlides.value, watchDrag: hasMultipleSlides.value }))

  const api = shallowRef<CarouselApi>()
  const selectedIndex = ref(0)
  const reducedMotion = usePreferredReducedMotion()

  // Scrolled out of view, the carousel stops: its video would keep decoding, and a slide of another height
  // would move the page under the reader
  const heroSection = ref<HTMLElement | null>(null)
  const isHeroVisible = useElementVisibility(heroSection, { initialValue: true })
  const setHeroSection = (el: Element | ComponentPublicInstance | null) => {
    heroSection.value = el as HTMLElement | null
  }

  // Autoplay stays off for reduced motion and pauses while the carousel is hovered, focused or out of view
  const { pause, resume } = useIntervalFn(() => api.value?.scrollNext(), AUTOPLAY_DELAY, { immediate: false })
  const canAutoplay = () => reducedMotion.value !== 'reduce' && hasMultipleSlides.value && isHeroVisible.value

  // Background videos: muted and looped; only the slide on screen plays, so the others don't
  // download and decode in the background. Nothing plays for visitors who prefer reduced motion.
  const videos = new Map<number, HTMLVideoElement>()

  function syncVideos() {
    videos.forEach((video, index) => {
      if (index === selectedIndex.value && isHeroVisible.value && reducedMotion.value !== 'reduce') {
        // Rejected when the browser blocks autoplay anyway; the first frame stays as a still
        video.play().catch(() => {})
      } else {
        video.pause()
      }
    })
  }

  /** Template ref for a slide's <video>: registers it so the active slide's video plays. */
  function registerVideo(index: number) {
    return (el: unknown) => {
      if (el instanceof HTMLVideoElement) {
        // Set as a property too: some browsers only allow muted autoplay when it's set before play()
        el.muted = true
        videos.set(index, el)
        syncVideos()
      } else {
        videos.delete(index)
      }
    }
  }

  // Slides keep their own height (a media-only slide is as tall as its photo / video at the current
  // width), and the band takes the active slide's height. Re-measured whenever a slide resizes, e.g.
  // when its photo / video finishes loading or the screen rotates.
  const activeSlideHeight = ref<number | null>(null)
  let slideObserver: ResizeObserver | null = null

  function syncHeight() {
    const node = api.value?.slideNodes()[selectedIndex.value]
    activeSlideHeight.value = node ? node.offsetHeight : null
  }

  const contentStyle = computed(() => (activeSlideHeight.value ? { height: `${activeSlideHeight.value}px` } : undefined))

  function observeSlides(value: NonNullable<CarouselApi>) {
    slideObserver?.disconnect()
    slideObserver = new ResizeObserver(syncHeight)
    value.slideNodes().forEach(node => slideObserver!.observe(node))
    syncHeight()
  }

  function setApi(value: CarouselApi) {
    api.value = value
  }

  function scrollTo(index: number) {
    api.value?.scrollTo(index)
  }

  function pauseAutoplay() {
    pause()
  }

  function resumeAutoplay() {
    if (canAutoplay()) resume()
  }

  watch(api, value => {
    if (!value) return
    selectedIndex.value = value.selectedScrollSnap()
    value.on('select', () => {
      selectedIndex.value = value.selectedScrollSnap()
    })
    value.on('reInit', () => observeSlides(value))
    observeSlides(value)
  })

  watch([selectedIndex, reducedMotion, isHeroVisible], syncVideos)
  watch(selectedIndex, syncHeight)

  watch([reducedMotion, hasMultipleSlides, isHeroVisible], () => {
    if (canAutoplay()) resume()
    else pause()
  })

  onMounted(() => {
    store.loadHeroSlides()
    resumeAutoplay()
  })

  onUnmounted(() => {
    slideObserver?.disconnect()
    slideObserver = null
  })

  // Rise-in for the office name; reduced motion keeps a plain fade
  const officeNameFrom = computed(() => (reducedMotion.value === 'reduce' ? { opacity: 0 } : { opacity: 0, y: 40 }))
  const officeNameTo = computed(() => (reducedMotion.value === 'reduce' ? { opacity: 1 } : { opacity: 1, y: 0 }))

  // 'reveal' runs SplitText; once every word is in, the same words render as initial + rest ('full'),
  // then the rest of each word (and the space after it) collapses away ('merged')
  const officeNamePhase = ref<OfficeNamePhase>('reveal')
  const officeWords = OFFICE_NAME.split(' ').map((word, index, words) => ({
    word,
    initial: word.charAt(0),
    rest: word.slice(1) + (index < words.length - 1 ? NBSP : ''),
  }))
  const { start: startOfficeNameMerge } = useTimeoutFn(
    () => {
      officeNamePhase.value = 'merged'
    },
    OFFICE_NAME_HOLD_MS,
    { immediate: false },
  )
  const onOfficeNameShown = () => {
    officeNamePhase.value = 'full'
    startOfficeNameMerge()
  }

  // One word unfolded at a time. Mouse hover and keyboard focus unfold it; touch has no hover, so a tap toggles
  // instead (touch pointers are ignored for hover, since a tap also fires enter/leave)
  const openInitial = ref<number | null>(null)
  const setInitialOpen = (index: number, open: boolean) => {
    if (open) openInitial.value = index
    else if (openInitial.value === index) openInitial.value = null
  }
  const hoverWord = (index: number, open: boolean, event: PointerEvent) => {
    if (event.pointerType === 'mouse') setInitialOpen(index, open)
  }
  // Keyboard focus only: a tap also focuses the initial, and opening here would be undone by the tap's toggle
  const focusWord = (index: number, open: boolean, event: FocusEvent) => {
    if (open && !(event.target as Element).matches(':focus-visible')) return
    setInitialOpen(index, open)
  }
  const tapInitial = (index: number, event: PointerEvent) => {
    if (event.pointerType === 'mouse') return
    openInitial.value = openInitial.value === index ? null : index
  }
  // A word shows in full while the name is whole, or when its initial is unfolded after the merge
  const isWordOpen = (index: number) =>
    officeNamePhase.value === 'full' || (officeNamePhase.value === 'merged' && openInitial.value === index)
  // After the merge the initials are spaced out as P . E . S . O; a word's dot folds away while it is unfolded
  const isSeparatorShown = (index: number) =>
    officeNamePhase.value === 'merged' && index < officeWords.length - 1 && !isWordOpen(index)

  return {
    setHeroSection,
    officeName: OFFICE_NAME,
    officeNameFrom,
    officeNameTo,
    officeNamePhase,
    officeWords,
    onOfficeNameShown,
    hoverWord,
    focusWord,
    isWordOpen,
    isSeparatorShown,
    officeNameSeparator: `${NBSP}.${NBSP}`,
    tapInitial,
    slides,
    isLoading,
    hasMultipleSlides,
    carouselOpts,
    selectedIndex,
    registerVideo,
    contentStyle,
    setApi,
    scrollTo,
    pauseAutoplay,
    resumeAutoplay,
  }
}
