import { computed, createApp, h, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch, type VNode } from 'vue'
import { useColorMode } from '@vueuse/core'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { Button } from '@/components/ui/button'
import {
  AGUSAN_DEL_SUR_MUNICIPALITIES,
  DEFAULT_MAP_CENTER,
  geocodeMapboxLocation,
  resolveMapboxStyle,
  resolveMapboxToken,
  type MapCoordinates,
} from '@/helpers/common/mapboxHelpers'
import { getLpiiBadgeProps, matchesGeographicLabel } from '@/helpers/peso/provincialPeso/skillRepositoryHelper'
import type { BarangaySkillRow, LpiiCategory } from '@/types/peso/provincialPeso/skillRepository'

/** BarangaySkillMap.vue's props */
export interface BarangaySkillMapProps {
  townName: string
  barangayRows: BarangaySkillRow[]
  selectedBarangay: string
}

/** BarangaySkillMap.vue's emits */
export interface BarangaySkillMapEmit {
  (e: 'select-barangay', name: string): void
  (e: 'view-barangay', name: string): void
}

interface UseBarangaySkillMapOptions {
  townName: () => string
  barangayRows: () => BarangaySkillRow[]
  selectedBarangay: () => string
  onSelectBarangay: (name: string) => void
  onViewBarangay: (name: string) => void
}

interface MarkerHandle {
  marker: mapboxgl.Marker
  app: { unmount: () => void }
  popupApp: { unmount: () => void }
  barangay: string
}

interface BarangayPosition extends MapCoordinates {
  /** No geocoder match near the town: placed around the town center instead */
  approximate: boolean
}

/** LPII terrain colors, the same tokens as the province map's legend (useSkillMap.ts) */
export const BARANGAY_MAP_TERRAINS: { tag: LpiiCategory; label: string; swatchClass: string }[] = [
  { tag: 'LOWLAND', label: 'Lowland', swatchClass: 'bg-success' },
  { tag: 'UPLAND', label: 'Upland', swatchClass: 'bg-warning' },
  { tag: 'WETLAND', label: 'Wetland', swatchClass: 'bg-info' },
]

const terrainSwatch = (tag: LpiiCategory | null) =>
  BARANGAY_MAP_TERRAINS.find((t) => t.tag === tag)?.swatchClass ?? 'bg-muted-foreground'

const MAP_STYLE = 'mapbox://styles/mapbox/standard'
const BASEMAP_IMPORT_ID = 'basemap'
const TOWN_ZOOM = 11
const FOCUS_ZOOM = 13.5
/** A geocoder hit farther than this from the town center is another place with the same name */
const MAX_DISTANCE_KM = 25
const GEOCODE_TYPES = 'locality,neighborhood,place'

const POPUP_OFFSET: mapboxgl.PopupOptions['offset'] = {
  top: [0, 6],
  'top-left': [0, 6],
  'top-right': [0, 6],
  bottom: [0, -40],
  'bottom-left': [0, -40],
  'bottom-right': [0, -40],
  left: [14, -20],
  right: [-14, -20],
}

function townCenter(town: string): MapCoordinates {
  const entry = AGUSAN_DEL_SUR_MUNICIPALITIES.find((m) => matchesGeographicLabel(m.municipality, town))
  return entry ? { latitude: entry.latitude, longitude: entry.longitude } : DEFAULT_MAP_CENTER
}

function distanceKm(a: MapCoordinates, b: MapCoordinates): number {
  const rad = Math.PI / 180
  const dLat = (b.latitude - a.latitude) * rad
  const dLng = (b.longitude - a.longitude) * rad
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(s))
}

/** Unmatched barangays sit on a ring around the town center so their markers don't stack */
function ringPosition(center: MapCoordinates, index: number, count: number): BarangayPosition {
  const angle = (2 * Math.PI * index) / Math.max(count, 1)
  const radius = 0.025 + 0.01 * (index % 2)
  return {
    latitude: center.latitude + radius * Math.sin(angle),
    longitude: center.longitude + radius * Math.cos(angle),
    approximate: true,
  }
}

function renderPopupContent(row: BarangaySkillRow, approximate: boolean, onView: (name: string) => void): VNode {
  const skills = row.topSkills.slice(0, 3)
  const maxSkillCount = Math.max(1, ...skills.map((s) => s.count))
  const terrain = getLpiiBadgeProps(row.lpiiTag)

  return h('div', { class: 'w-64 font-sans text-card-foreground' }, [
    h('div', { class: 'px-4 pt-4 pb-3 pr-10' }, [
      h('h3', { class: 'text-sm font-semibold leading-tight' }, row.name),
      h('div', { class: 'mt-1 flex items-center gap-1.5 text-xs text-muted-foreground' }, [
        h('span', { class: ['size-2 shrink-0 rounded-full', terrainSwatch(row.lpiiTag)] }),
        terrain.label,
        approximate ? ' · approximate location' : null,
      ]),
    ]),
    h('div', { class: 'space-y-4 border-t border-border px-4 py-3' }, [
      h('div', { class: 'flex items-baseline justify-between gap-2' }, [
        h('span', { class: 'text-xs text-muted-foreground' }, 'Registered applicants'),
        h('span', { class: 'text-2xl font-bold tracking-tight tabular-nums' }, row.applicantsCount.toLocaleString()),
      ]),
      h('div', { class: 'space-y-2' }, [
        h('p', { class: 'text-xs font-medium text-muted-foreground' }, 'Top skills'),
        skills.length > 0
          ? h(
              'ol',
              { class: 'space-y-2' },
              skills.map((s) =>
                h('li', { class: 'space-y-1' }, [
                  h('div', { class: 'flex items-center justify-between gap-2 text-xs' }, [
                    h('span', { class: 'truncate font-medium' }, s.name),
                    h('span', { class: 'shrink-0 tabular-nums text-muted-foreground' }, `${s.count}`),
                  ]),
                  h('div', { class: 'h-1 overflow-hidden rounded-full bg-muted' }, [
                    h('div', { class: 'h-full rounded-full bg-primary/70', style: { width: `${(s.count / maxSkillCount) * 100}%` } }),
                  ]),
                ])
              )
            )
          : h('p', { class: 'text-xs text-muted-foreground' }, 'No registered skills yet.'),
      ]),
    ]),
    row.applicantsCount > 0
      ? h('div', { class: 'px-4 pb-4' }, [
          h(Button, { size: 'sm', class: 'w-full cursor-pointer', onClick: () => onView(row.name) }, () => 'View applicants'),
        ])
      : null,
  ])
}

/**
 * The Municipal PESO's town on a map, one marker per barangay (Skill Mapping). Barangays have no stored
 * coordinates, so each is looked up with the Mapbox geocoder near the town center; results are cached in
 * the browser for 30 days (mapboxHelpers), so the lookups happen once per barangay, not per visit.
 */
export function useBarangaySkillMap(props: BarangaySkillMapProps, emit: BarangaySkillMapEmit) {
  const options: UseBarangaySkillMapOptions = {
    townName: () => props.townName,
    barangayRows: () => props.barangayRows,
    selectedBarangay: () => props.selectedBarangay,
    onSelectBarangay: (name) => emit('select-barangay', name),
    onViewBarangay: (name) => emit('view-barangay', name),
  }
  // The map's element: BarangaySkillMap.vue's ref="mapContainer"
  const mapContainer = useTemplateRef<HTMLDivElement>('mapContainer')
  const map = shallowRef<mapboxgl.Map | null>(null)
  const markerHandles = shallowRef<MarkerHandle[]>([])
  const positions = shallowRef(new Map<string, BarangayPosition>())
  const isReady = ref(false)
  const isLocating = ref(false)
  const mapboxToken = resolveMapboxToken()

  const colorMode = useColorMode()
  const lightPreset = computed(() => (colorMode.state.value === 'dark' ? 'night' : 'day'))
  const center = computed(() => townCenter(options.townName()))

  const approximateCount = computed(
    () => options.barangayRows().filter((row) => positions.value.get(row.name)?.approximate).length
  )

  /** Legend line for barangays the geocoder didn't find; '' when every one was found */
  const approximateNote = computed(() => {
    const count = approximateCount.value
    if (count === 0) return ''
    return `${count} ${count === 1 ? 'barangay is' : 'barangays are'} placed around the town center (location not found).`
  })

  const showLoading = computed(() => Boolean(mapboxToken) && !isReady.value)
  const showLocating = computed(() => isReady.value && isLocating.value)
  const showResetView = computed(() => Boolean(props.selectedBarangay))

  // A newer lookup (another town, a refresh) wins over a slower older one
  let locateSequence = 0

  async function locateBarangays() {
    const rows = options.barangayRows()
    const town = options.townName()
    if (!town || rows.length === 0) return
    const sequence = ++locateSequence
    const origin = center.value
    isLocating.value = true

    const found = await Promise.all(
      rows.map((row) =>
        geocodeMapboxLocation(`${row.name}, ${town}, Agusan del Sur, Philippines`, mapboxToken, {
          proximity: origin,
          types: GEOCODE_TYPES,
        })
      )
    )
    if (sequence !== locateSequence) return

    const unmatched = rows.filter((_, i) => {
      const hit = found[i]
      return !hit || distanceKm(hit, origin) > MAX_DISTANCE_KM
    })
    const next = new Map<string, BarangayPosition>()
    rows.forEach((row, i) => {
      const hit = found[i]
      if (hit && distanceKm(hit, origin) <= MAX_DISTANCE_KM) next.set(row.name, { ...hit, approximate: false })
    })
    unmatched.forEach((row, i) => next.set(row.name, ringPosition(origin, i, unmatched.length)))

    positions.value = next
    isLocating.value = false
    renderAllMarkers()
  }

  function clearMarkers() {
    for (const handle of markerHandles.value) {
      handle.marker.remove()
      handle.app.unmount()
      handle.popupApp.unmount()
    }
    markerHandles.value = []
  }

  function createMarker(row: BarangaySkillRow, position: BarangayPosition, targetMap: mapboxgl.Map): MarkerHandle {
    const el = document.createElement('div')
    el.className = 'group pointer-events-auto cursor-pointer select-none'

    const app = createApp({
      render() {
        const hasApplicants = row.applicantsCount > 0
        const isSelected = matchesGeographicLabel(options.selectedBarangay(), row.name)
        return h(
          'div',
          {
            role: 'button',
            tabindex: 0,
            'aria-label': `${row.name}, ${row.applicantsCount} applicants`,
            class: [
              'relative flex flex-col items-center transition-transform duration-150 ease-out',
              isSelected ? 'z-40 -translate-y-1' : 'z-10 group-hover:z-30 group-hover:-translate-y-0.5',
            ],
            onClick: (e: MouseEvent) => {
              e.stopPropagation()
              options.onSelectBarangay(isSelected ? '' : row.name)
            },
            onKeydown: (e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                ;(e.currentTarget as HTMLElement).click()
              }
            },
          },
          [
            h(
              'div',
              {
                class: [
                  'flex items-center gap-1.5 rounded-lg border px-2 py-1 shadow-md transition-all duration-150',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-primary/20'
                    : hasApplicants
                      ? 'border-border bg-card/95 text-card-foreground backdrop-blur-sm group-hover:border-primary/60 group-hover:shadow-lg'
                      : 'border-border/60 bg-muted/90 text-muted-foreground opacity-75 group-hover:opacity-100',
                ],
              },
              [
                h('span', { class: ['size-2 shrink-0 rounded-full', terrainSwatch(row.lpiiTag)] }),
                h('span', { class: 'text-[11px] font-semibold tracking-tight whitespace-nowrap' }, row.name),
                h(
                  'span',
                  {
                    class: [
                      'text-[11px] font-bold leading-none tabular-nums',
                      isSelected ? 'text-primary-foreground' : hasApplicants ? 'text-primary' : 'text-muted-foreground',
                    ],
                  },
                  `${row.applicantsCount}`
                ),
              ]
            ),
            h('div', {
              class: [
                'size-0 -mt-px border-x-[5px] border-t-[6px] border-x-transparent pointer-events-none',
                isSelected ? 'border-t-primary' : 'border-t-border',
              ],
            }),
          ]
        )
      },
    })
    app.mount(el)

    // Rendered with Vue (not innerHTML) so skill names from the database are escaped
    const popupContent = document.createElement('div')
    const popupApp = createApp({ render: () => renderPopupContent(row, position.approximate, options.onViewBarangay) })
    popupApp.mount(popupContent)

    const popup = new mapboxgl.Popup({
      offset: POPUP_OFFSET,
      closeButton: true,
      closeOnClick: false,
      maxWidth: '280px',
      focusAfterOpen: false,
    }).setDOMContent(popupContent)

    const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat([position.longitude, position.latitude])
      .setPopup(popup)
      .addTo(targetMap)

    return { marker, app, popupApp, barangay: row.name }
  }

  function renderAllMarkers() {
    const targetMap = map.value
    if (!targetMap || !isReady.value) return
    clearMarkers()
    const handles: MarkerHandle[] = []
    for (const row of options.barangayRows()) {
      const position = positions.value.get(row.name)
      if (position) handles.push(createMarker(row, position, targetMap))
    }
    markerHandles.value = handles
    openSelectedPopup()
  }

  function openSelectedPopup() {
    const name = options.selectedBarangay()
    if (!name) return
    const match = markerHandles.value.find((handle) => matchesGeographicLabel(handle.barangay, name))
    const popup = match?.marker.getPopup()
    if (match && popup && !popup.isOpen()) match.marker.togglePopup()
  }

  function flyTo(name: string) {
    if (!map.value) return
    const position = name ? positions.value.get(name) : null
    const target = position ?? center.value
    map.value.flyTo({ center: [target.longitude, target.latitude], zoom: position ? FOCUS_ZOOM : TOWN_ZOOM, duration: 900 })
  }

  function resetView() {
    options.onSelectBarangay('')
    flyTo('')
  }

  watch(options.selectedBarangay, (name) => {
    flyTo(name)
    renderAllMarkers()
  })

  // New rows (first load, refresh, filters): look up any barangay not placed yet, then redraw
  watch(
    () => options.barangayRows().map((row) => row.name).join('|') + '#' + options.barangayRows().map((r) => r.applicantsCount).join(','),
    () => {
      const missing = options.barangayRows().some((row) => !positions.value.has(row.name))
      if (missing) void locateBarangays()
      else renderAllMarkers()
    }
  )

  watch(center, (point) => map.value?.jumpTo({ center: [point.longitude, point.latitude], zoom: TOWN_ZOOM }))

  watch(lightPreset, (preset) => map.value?.setConfigProperty(BASEMAP_IMPORT_ID, 'lightPreset', preset))

  function initializeMap() {
    if (!mapContainer.value || map.value || !mapboxToken) return
    mapboxgl.accessToken = mapboxToken

    const instance = new mapboxgl.Map({
      container: mapContainer.value,
      style: resolveMapboxStyle(MAP_STYLE),
      config: {
        [BASEMAP_IMPORT_ID]: {
          lightPreset: lightPreset.value,
          show3dObjects: false,
          showPointOfInterestLabels: true,
          showTransitLabels: true,
          showPlaceLabels: true,
          showRoadLabels: true,
        },
      },
      pitch: 0,
      center: [center.value.longitude, center.value.latitude],
      zoom: TOWN_ZOOM,
      minZoom: 8,
      maxZoom: 17,
      attributionControl: false,
    })
    instance.addControl(new mapboxgl.NavigationControl({ showCompass: true }), 'top-right')
    instance.addControl(new mapboxgl.FullscreenControl(), 'top-right')
    instance.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right')

    instance.on('load', () => {
      isReady.value = true
      if (options.barangayRows().length) void locateBarangays()
    })
    map.value = instance
  }

  onMounted(() => void nextTick(initializeMap))

  onBeforeUnmount(() => {
    locateSequence++
    clearMarkers()
    map.value?.remove()
    map.value = null
  })

  return {
    mapboxToken,
    terrains: BARANGAY_MAP_TERRAINS,
    showLoading,
    showLocating,
    showResetView,
    approximateNote,
    resetView,
  }
}
