import { computed, createApp, h, nextTick, onBeforeUnmount, onMounted, shallowRef, ref, watch, type Ref, type VNode } from 'vue'
import { useColorMode } from '@vueuse/core'
import mapboxgl from 'mapbox-gl'
import {
  AGUSAN_DEL_SUR_MUNICIPALITIES,
  DEFAULT_MAP_CENTER,
  type MapCoordinates,
  resolveMapboxStyle,
  resolveMapboxToken,
} from '@/helpers/common/mapboxHelpers'
import { matchesGeographicLabel, normalizeGeographicLabel, normalizeText } from '@/helpers/peso/provincialPeso/skillRepositoryHelper'
import type { SkillsDemandMapPlaceCount, SkillsDemandMapRow, SkillsDemandMapView } from '@/types/peso/provincialPeso/skillsTraining'

/** How a municipality stands: short of jobseekers, has some to spare for others, or neither */
export type DemandMapTone = 'gap' | 'supply' | 'balanced'

/** Marker / legend colors, as semantic tokens so they follow the theme */
export const DEMAND_MAP_TONES: { key: DemandMapTone; label: string; swatchClass: string }[] = [
  { key: 'gap', label: 'Has a gap', swatchClass: 'bg-destructive' },
  { key: 'supply', label: 'Can supply others', swatchClass: 'bg-success' },
  { key: 'balanced', label: 'Covered', swatchClass: 'bg-muted-foreground' },
]

export const demandMapTone = (row: SkillsDemandMapRow): DemandMapTone => (row.gap > 0 ? 'gap' : row.can_supply > 0 ? 'supply' : 'balanced')

const MAP_STYLE = 'mapbox://styles/mapbox/standard'
const BASEMAP_IMPORT_ID = 'basemap'
const OVERVIEW_ZOOM = 8.8
const FOCUS_ZOOM = 11.5

// The marker is anchored at its bottom tip, so popups above it must clear the marker body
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

const COORDINATES = new Map<string, MapCoordinates>()
for (const entry of AGUSAN_DEL_SUR_MUNICIPALITIES) {
  const coords: MapCoordinates = { latitude: entry.latitude, longitude: entry.longitude }
  COORDINATES.set(normalizeText(entry.municipality), coords)
  COORDINATES.set(normalizeGeographicLabel(entry.municipality), coords)
}

/** Only Agusan del Sur municipalities have a place on the map */
export function demandMapCoordinates(name?: string | null): MapCoordinates | undefined {
  if (!name) return undefined
  return COORDINATES.get(normalizeGeographicLabel(name)) || COORDINATES.get(normalizeText(name))
}

const placeList = (places: SkillsDemandMapPlaceCount[]) => places.map((p) => `${p.place} (${p.count.toLocaleString()})`).join(', ')

function renderMetric(label: string, value: number, valueClass = ''): VNode {
  return h('div', { class: 'space-y-0.5' }, [
    h('p', { class: 'text-[11px] text-muted-foreground' }, label),
    h('p', { class: ['text-base font-bold tabular-nums', valueClass] }, value.toLocaleString()),
  ])
}

/** A skill or course name that opens its detail page */
function renderItemButton(key: string, name: string, onViewItem?: (key: string) => void): VNode {
  return h(
    'button',
    {
      type: 'button',
      class: 'min-w-0 cursor-pointer truncate text-left font-medium hover:text-primary hover:underline focus-visible:underline focus-visible:outline-none',
      title: name,
      onClick: () => onViewItem?.(key),
    },
    name,
  )
}

/** The courses most of its jobseekers have, with relative bars (courses view) */
function renderHeld(row: SkillsDemandMapRow, onViewItem?: (key: string) => void): VNode {
  const max = Math.max(1, ...row.top_held.map((item) => item.count))
  return h('div', { class: 'space-y-2' }, [
    h('p', { class: 'text-xs font-medium text-muted-foreground' }, `Jobseekers' courses (${row.held_count.toLocaleString()})`),
    row.top_held.length
      ? h(
          'ol',
          { class: 'space-y-2' },
          row.top_held.map((item) =>
            h('li', { class: 'space-y-1 text-xs' }, [
              h('div', { class: 'flex items-center justify-between gap-2' }, [
                renderItemButton(item.key, item.name, onViewItem),
                h('span', { class: 'shrink-0 tabular-nums text-muted-foreground' }, item.count.toLocaleString()),
              ]),
              h('div', { class: 'h-1 overflow-hidden rounded-full bg-muted' }, [
                h('div', { class: 'h-full rounded-full bg-primary/70', style: { width: `${(item.count / max) * 100}%` } }),
              ]),
            ]),
          ),
        )
      : h('p', { class: 'text-xs text-muted-foreground' }, 'No course on its jobseekers\' records.'),
  ])
}

function renderPopupContent(row: SkillsDemandMapRow, view: SkillsDemandMapView, onViewItem?: (key: string) => void): VNode {
  const noun = view === 'courses' ? 'course' : 'skill'
  return h('div', { class: 'w-80 font-sans text-card-foreground' }, [
    h('div', { class: 'px-4 pt-4 pb-3 pr-10' }, [
      h('h3', { class: 'text-sm font-semibold leading-tight' }, row.place),
      h(
        'p',
        { class: 'mt-0.5 text-xs text-muted-foreground tabular-nums' },
        `${row.items_in_demand.toLocaleString()} ${noun}${row.items_in_demand === 1 ? '' : 's'} in demand · ${row.items_with_gap.toLocaleString()} with a gap`,
      ),
    ]),

    h('div', { class: 'max-h-80 space-y-4 overflow-y-auto border-t border-border px-4 py-3' }, [
      h('div', { class: 'grid grid-cols-4 gap-2' }, [
        renderMetric('Demand', row.demand),
        renderMetric('Supply', row.supply),
        renderMetric('Gap', row.gap, row.gap > 0 ? 'text-destructive' : 'text-muted-foreground'),
        renderMetric('Can supply', row.can_supply, row.can_supply > 0 ? 'text-success' : 'text-muted-foreground'),
      ]),

      view === 'courses' ? renderHeld(row, onViewItem) : null,

      // Its biggest gaps, and who has jobseekers to spare for each
      h('div', { class: 'space-y-2' }, [
        h('p', { class: 'text-xs font-medium text-muted-foreground' }, 'Biggest gaps'),
        row.top_gaps.length
          ? h(
              'ul',
              { class: 'space-y-2' },
              row.top_gaps.map((item) =>
                h('li', { class: 'space-y-0.5 text-xs' }, [
                  h('div', { class: 'flex items-center justify-between gap-2' }, [
                    renderItemButton(item.key, item.name, onViewItem),
                    h('span', { class: 'shrink-0 font-semibold tabular-nums text-destructive' }, `${item.gap.toLocaleString()} short`),
                  ]),
                  h(
                    'p',
                    { class: 'text-[11px] leading-snug text-muted-foreground' },
                    item.places.length ? `Supply from: ${placeList(item.places)}` : 'No municipality has jobseekers to spare',
                  ),
                ]),
              ),
            )
          : h('p', { class: 'text-xs text-muted-foreground' }, 'No gap: its own jobseekers cover the demand.'),
      ]),

      // What it can supply, and who needs it
      h('div', { class: 'space-y-2' }, [
        h('p', { class: 'text-xs font-medium text-muted-foreground' }, 'Can supply to others'),
        row.top_supply.length
          ? h(
              'ul',
              { class: 'space-y-2' },
              row.top_supply.map((item) =>
                h('li', { class: 'space-y-0.5 text-xs' }, [
                  h('div', { class: 'flex items-center justify-between gap-2' }, [
                    renderItemButton(item.key, item.name, onViewItem),
                    h('span', { class: 'shrink-0 font-semibold tabular-nums text-success' }, `${item.surplus.toLocaleString()} to spare`),
                  ]),
                  h('p', { class: 'text-[11px] leading-snug text-muted-foreground' }, `Needed in: ${placeList(item.places)}`),
                ]),
              ),
            )
          : h('p', { class: 'text-xs text-muted-foreground' }, 'No jobseekers another municipality is short of.'),
      ]),
    ]),
  ])
}

interface MarkerHandle {
  marker: mapboxgl.Marker
  app: { unmount: () => void }
  popupApp: { unmount: () => void }
  place: string
}

export interface UseSkillsDemandMapboxOptions {
  mapContainer: Ref<HTMLDivElement | null>
  rows: () => SkillsDemandMapRow[]
  selected: () => string
  onSelect: (place: string) => void
  view: () => SkillsDemandMapView
  onViewItem: (key: string) => void
}

/** The Skills Demand map: one marker per municipality, colored by its gap or the supply it can spare */
export function useSkillsDemandMapbox(options: UseSkillsDemandMapboxOptions) {
  const map = shallowRef<mapboxgl.Map | null>(null)
  const markerHandles = shallowRef<MarkerHandle[]>([])
  const isReady = ref(false)
  const mapboxToken = resolveMapboxToken()

  const colorMode = useColorMode()
  const lightPreset = computed(() => (colorMode.state.value === 'dark' ? 'night' : 'day'))

  function clearMarkers() {
    for (const handle of markerHandles.value) {
      handle.marker.remove()
      handle.app.unmount()
      handle.popupApp.unmount()
    }
    markerHandles.value = []
  }

  function createMarker(targetMap: mapboxgl.Map, row: SkillsDemandMapRow, coordinates: MapCoordinates): MarkerHandle {
    const el = document.createElement('div')
    el.className = 'group pointer-events-auto cursor-pointer select-none'
    const tone = demandMapTone(row)
    const isSelected = matchesGeographicLabel(options.selected(), row.place)
    const value = tone === 'gap' ? row.gap.toLocaleString() : tone === 'supply' ? `+${row.can_supply.toLocaleString()}` : '0'
    const valueLabel = tone === 'gap' ? `gap of ${row.gap}` : tone === 'supply' ? `can supply ${row.can_supply}` : 'demand covered'

    const app = createApp({
      render: () =>
        h(
          'div',
          {
            role: 'button',
            tabindex: 0,
            'aria-label': `${row.place}, ${valueLabel}`,
            class: [
              'relative flex flex-col items-center transition-transform duration-150 ease-out',
              isSelected ? 'z-40 -translate-y-1' : 'z-10 group-hover:z-30 group-hover:-translate-y-0.5',
            ],
            onClick: (e: MouseEvent) => {
              e.stopPropagation()
              options.onSelect(isSelected ? '' : row.place)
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
                  'flex items-center gap-2 rounded-lg border px-2 py-1 shadow-md transition-all duration-150',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-primary/20'
                    : 'border-border bg-card/95 text-card-foreground backdrop-blur-sm group-hover:border-primary/60 group-hover:shadow-lg',
                ],
              },
              [
                h('span', { class: ['size-2 shrink-0 rounded-full', DEMAND_MAP_TONES.find((t) => t.key === tone)?.swatchClass] }),
                h('span', { class: 'text-[11px] font-semibold tracking-tight whitespace-nowrap' }, row.place),
                h(
                  'span',
                  {
                    class: [
                      'text-[11px] font-bold leading-none tabular-nums',
                      isSelected ? 'text-primary-foreground' : tone === 'gap' ? 'text-destructive' : tone === 'supply' ? 'text-success' : 'text-muted-foreground',
                    ],
                  },
                  value,
                ),
              ],
            ),
            h('div', {
              class: [
                'size-0 -mt-px border-x-[5px] border-t-[6px] border-x-transparent pointer-events-none',
                isSelected ? 'border-t-primary' : 'border-t-border',
              ],
            }),
          ],
        ),
    })
    app.mount(el)

    // Rendered via Vue (not innerHTML) so DB-sourced skill, course and place names are always escaped
    const popupContent = document.createElement('div')
    const popupApp = createApp({ render: () => renderPopupContent(row, options.view(), options.onViewItem) })
    popupApp.mount(popupContent)

    const popup = new mapboxgl.Popup({ offset: POPUP_OFFSET, closeButton: true, closeOnClick: false, maxWidth: '340px', focusAfterOpen: false })
      .setDOMContent(popupContent)

    const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat([coordinates.longitude, coordinates.latitude])
      .setPopup(popup)
      .addTo(targetMap)

    return { marker, app, popupApp, place: row.place }
  }

  function renderMarkers() {
    const targetMap = map.value
    if (!targetMap || !isReady.value) return
    clearMarkers()
    const handles: MarkerHandle[] = []
    for (const row of options.rows()) {
      const coords = demandMapCoordinates(row.place)
      if (coords) handles.push(createMarker(targetMap, row, coords))
    }
    markerHandles.value = handles

    const selected = options.selected()
    const match = selected ? handles.find((handle) => matchesGeographicLabel(handle.place, selected)) : undefined
    if (match && !match.marker.getPopup()?.isOpen()) match.marker.togglePopup()
  }

  function flyTo(place: string) {
    if (!map.value) return
    const coords = place ? demandMapCoordinates(place) : undefined
    if (place && !coords) return
    map.value.flyTo({
      center: coords ? [coords.longitude, coords.latitude] : [DEFAULT_MAP_CENTER.longitude, DEFAULT_MAP_CENTER.latitude],
      zoom: coords ? FOCUS_ZOOM : OVERVIEW_ZOOM,
      duration: 900,
    })
  }

  watch(options.selected, (place) => {
    flyTo(place)
    renderMarkers()
  })
  watch(options.rows, renderMarkers)
  watch(lightPreset, (preset) => map.value?.setConfigProperty(BASEMAP_IMPORT_ID, 'lightPreset', preset))

  function initializeMap() {
    if (!options.mapContainer.value || map.value || !mapboxToken) return
    mapboxgl.accessToken = mapboxToken

    const instance = new mapboxgl.Map({
      container: options.mapContainer.value,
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
      center: [DEFAULT_MAP_CENTER.longitude, DEFAULT_MAP_CENTER.latitude],
      zoom: OVERVIEW_ZOOM,
      minZoom: 7,
      maxZoom: 16,
      attributionControl: false,
    })
    instance.addControl(new mapboxgl.NavigationControl({ showCompass: true }), 'top-right')
    instance.addControl(new mapboxgl.FullscreenControl(), 'top-right')
    instance.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right')
    instance.on('load', () => {
      isReady.value = true
      renderMarkers()
      if (options.selected()) flyTo(options.selected())
    })
    map.value = instance
  }

  onMounted(() => void nextTick(initializeMap))
  onBeforeUnmount(() => {
    clearMarkers()
    map.value?.remove()
    map.value = null
  })

  return { mapboxToken, isReady }
}
