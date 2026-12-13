import { computed, createApp, h, nextTick, onBeforeUnmount, onMounted, ref, unref, watch, type MaybeRef, type Ref } from 'vue'
import mapboxgl from 'mapbox-gl'
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage } from '@/components/ui/avatar'
import { userAccountService } from '@/services/admin/userAccountService'
import { getAllProvinces, getCities, getBarangays } from '@/helpers/common/psgcHelpers'
import { getOrSetPersistentCache, getPersistentCacheValue, removePersistentCacheValue } from '@/helpers/common/persistentCache'
import {
	DEFAULT_MAP_CENTER,
	DEFAULT_MAPBOX_STYLE,
	resolveMapboxToken,
	resolveMapboxStyle,
	buildLocationQuery,
	geocodeMapboxLocation,
	AGUSAN_DEL_SUR_MUNICIPALITIES,
	type MapCoordinates,
} from '@/helpers/common/mapboxHelpers'
import type { ProfileLocationRow, ProfileLocationSample } from '@/types/admin/userAccounts'
import { toCountedFilterOptions } from '@/helpers/common/searchSelectHelper'

export { AGUSAN_DEL_SUR_MUNICIPALITIES }

// Accounts counted per barangay (core.admin_profile_locations, migration 161), not every account
const GEOGRAPHIC_PROFILES_CACHE_KEY = 'geographic-map:locations'
const GEOGRAPHIC_PSGC_CACHE_KEY = 'geographic-map:agusan-del-sur-municipality-barangay-counts'
const GEOGRAPHIC_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30

const DEFAULT_PROVINCE_LOCATIONS: JumpLocationEntry[] = [
	{ province: 'Agusan del Sur', latitude: 8.55251025178305, longitude: 125.94684817739258 },
]

const DEFAULT_MUNICIPALITY_LOCATIONS: JumpLocationEntry[] = AGUSAN_DEL_SUR_MUNICIPALITIES

const DEFAULT_BARANGAY_LOCATIONS: JumpLocationEntry[] = []

const AGUSAN_DEL_SUR_MUNICIPALITY_INDEX = new Map(
	AGUSAN_DEL_SUR_MUNICIPALITIES.map((location) => [normalizeText(location.municipality), location])
)

interface JumpLocationEntry extends MapCoordinates {
	province?: string
	municipality?: string
	barangay?: string
}

interface UseGeographicMapOptions {
	mapContainer?: Ref<HTMLDivElement | null>
	latitude?: MaybeRef<number | null>
	longitude?: MaybeRef<number | null>
	label?: MaybeRef<string>
	zoom?: MaybeRef<number>
	style?: MaybeRef<string | null | undefined>
	defaultCenter?: MapCoordinates
	provinceLocations?: MaybeRef<JumpLocationEntry[] | null | undefined>
	municipalityLocations?: MaybeRef<JumpLocationEntry[] | null | undefined>
	barangayLocations?: MaybeRef<JumpLocationEntry[] | null | undefined>
}

	type ViewMode = 'all' | 'municipalities' | 'barangay'

type MarkerAppHandle = {
	unmount: () => void
}

type MapboxMarkerHandle = {
	remove: () => void
}

interface DirectoryMarkerEntry {
	marker: MapboxMarkerHandle
	app: MarkerAppHandle
}

interface MunicipalityMarkerGroup {
	key: string
	label: string
	/** Accounts in the town (all its barangays) */
	total: number
	/** Up to 4 accounts per barangay, for the marker's avatars */
	samples: ProfileLocationSample[]
}

type LocationKeyFields = Pick<ProfileLocationRow, 'geographic' | 'province' | 'region'>

interface MunicipalitySummaryRow {
	name: string
	users: number
	barangays: number
	lowlandUsers: number
	uplandUsers: number
	wetlandUsers: number
}

interface MunicipalityBarangayCount {
	name: string
	barangays: number
}

/** Accounts across location rows */
function sumTotals(rows: ProfileLocationRow[]) {
	return rows.reduce((sum, row) => sum + row.total, 0)
}

function normalizeText(value?: string | null) {
	return value?.trim().toLowerCase() ?? ''
}

function matchesText(left?: string | null, right?: string | null) {
	return normalizeText(left) === normalizeText(right)
}

function findAgusanDelSurMunicipalityLocation(municipality?: string | null) {
	return AGUSAN_DEL_SUR_MUNICIPALITY_INDEX.get(normalizeText(municipality)) ?? null
}

function getDisplayName(record: ProfileLocationSample) {
	return [record.firstname, record.middlename, record.lastname].filter(Boolean).join(' ').trim() || record.username || 'User'
}

function getInitials(displayName: string) {
	return displayName
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? '')
		.join('') || 'U'
}

function getRoleBorderClass(role?: string | null) {
	switch (role) {
		case 'admin':
			return 'border-red-500'
		case 'applicant':
			return 'border-blue-500'
		case 'provincial_peso':
			return 'border-orange-500'
		case 'municipal_peso':
			return 'border-green-500'
		case 'company_owner':
		case 'company_member':
			return 'border-violet-500'
		case 'dole':
			return 'border-yellow-500'
		default:
			return 'border-border'
	}
}

function hashText(value: string) {
	let hash = 0
	for (let index = 0; index < value.length; index += 1) {
		hash = (hash << 5) - hash + value.charCodeAt(index)
		hash |= 0
	}
	return Math.abs(hash)
}

function createFallbackCoordinates(seed: string, index: number): MapCoordinates {
	const hash = hashText(`${seed}:${index}`)
	const angle = (hash % 360) * (Math.PI / 180)
	const distance = 0.18 + ((hash % 700) / 700) * 0.22

	return {
		latitude: DEFAULT_MAP_CENTER.latitude + Math.sin(angle) * distance,
		longitude: DEFAULT_MAP_CENTER.longitude + Math.cos(angle) * distance,
	}
}

function offsetDuplicateCoordinates(coordinates: MapCoordinates, occurrence: number) {
	if (occurrence <= 0) return coordinates

	const angle = occurrence * 2.399963229728653
	const distance = 0.012 * occurrence

	return {
		latitude: coordinates.latitude + Math.sin(angle) * distance,
		longitude: coordinates.longitude + Math.cos(angle) * distance,
	}
}

function getMunicipalityKey(record: LocationKeyFields) {
	return [normalizeText(record.geographic), normalizeText(record.province), normalizeText(record.region)]
		.filter(Boolean)
		.join(':')
}

function getMunicipalityLabel(record: LocationKeyFields) {
	return record.geographic?.trim() || 'Unknown municipality'
}

function groupRecordsByMunicipality(records: ProfileLocationRow[]) {
	const groups = new Map<string, MunicipalityMarkerGroup>()

	for (const [index, record] of records.entries()) {
		const municipalityKey = getMunicipalityKey(record)
		const groupKey = municipalityKey || `record:${record.samples[0]?.id ?? index}`
		const existing = groups.get(groupKey)
		if (existing) {
			existing.total += record.total
			existing.samples.push(...record.samples)
			continue
		}

		groups.set(groupKey, {
			key: groupKey,
			label: getMunicipalityLabel(record),
			total: record.total,
			samples: [...record.samples],
		})
	}

	return [...groups.values()]
}

export function useGeographicMap(options: UseGeographicMapOptions = {}) {
	const internalMapContainer = ref<HTMLDivElement | null>(null)
	const mapContainer = options.mapContainer ?? internalMapContainer
	const map = ref<mapboxgl.Map | null>(null)
	const markerEntries = ref<DirectoryMarkerEntry[]>([])
	const records = ref<ProfileLocationRow[]>([])
	const isRecordsLoading = ref(false)
	const mapboxToken = resolveMapboxToken()
	const mapStyle = computed(() => resolveMapboxStyle(unref(options.style) ?? DEFAULT_MAPBOX_STYLE))
	const defaultCenter = computed(() => options.defaultCenter ?? DEFAULT_MAP_CENTER)
	const provinceLocationEntries = computed(() => unref(options.provinceLocations) ?? DEFAULT_PROVINCE_LOCATIONS)
	const municipalityLocationEntries = computed(() => unref(options.municipalityLocations) ?? DEFAULT_MUNICIPALITY_LOCATIONS)
	const barangayLocationEntries = computed(() => unref(options.barangayLocations) ?? DEFAULT_BARANGAY_LOCATIONS)
	const viewMode = ref<ViewMode>('all')
	const selectedProvince = ref<string>('')
	const selectedMunicipality = ref<string>('')
	const selectedBarangay = ref<string>('')
	const isReady = ref(false)
	const isGeocoding = ref(false)
	const geoError = ref<string | null>(null)
	const psgcMunicipalityEntries = ref<{ name: string; code: string }[]>([])
	const psgcMunicipalityBarangayCounts = ref<MunicipalityBarangayCount[]>([])
	const cachedProfiles = getPersistentCacheValue<ProfileLocationRow[]>(GEOGRAPHIC_PROFILES_CACHE_KEY)
	const cachedMunicipalityCounts = getPersistentCacheValue<MunicipalityBarangayCount[]>(GEOGRAPHIC_PSGC_CACHE_KEY)
	if (cachedProfiles !== null) {
		records.value = cachedProfiles
	}
	if (cachedMunicipalityCounts !== null) {
		psgcMunicipalityBarangayCounts.value = cachedMunicipalityCounts
	}

	// When true, the map was just created and we should preserve
	// the initial center/zoom rather than auto-fitting to markers.
	const initialLoad = ref(true)
	const municipalities = computed(() => {
		const seen = new Map<string, { name: string; count: number }>()
		for (const record of records.value) {
			if (selectedProvince.value && normalizeText(record.province) !== normalizeText(selectedProvince.value)) continue
			const name = record.geographic?.trim()
			if (!name) continue
			const key = normalizeText(name)
			const entry = seen.get(key)
			seen.set(key, entry ? { ...entry, count: entry.count + record.total } : { name, count: record.total })
		}
		return [...seen.values()].sort((left, right) => left.name.localeCompare(right.name))
	})

	const provinces = computed(() => {
		const seen = new Map<string, { name: string; count: number }>()
		for (const record of records.value) {
			const name = record.province?.trim()
			if (!name) continue
			const key = normalizeText(name)
			const entry = seen.get(key)
			seen.set(key, entry ? { ...entry, count: entry.count + record.total } : { name, count: record.total })
		}
		return [...seen.values()].sort((left, right) => left.name.localeCompare(right.name))
	})

	const municipalityRows = computed<MunicipalitySummaryRow[]>(() => {
		const municipalityNames = new Map<string, string>()
		const barangayCountLookup = new Map(
			psgcMunicipalityBarangayCounts.value.map((entry) => [normalizeText(entry.name), entry.barangays])
		)

		const municipalitySource = psgcMunicipalityEntries.value.length
			? psgcMunicipalityEntries.value.map((entry) => entry.name)
			: AGUSAN_DEL_SUR_MUNICIPALITIES.map((entry) => entry.municipality).filter((value): value is string => Boolean(value))

		for (const location of municipalitySource) {
			municipalityNames.set(normalizeText(location), location)
		}

		for (const record of records.value) {
			const municipality = record.geographic?.trim()
			if (!municipality) continue
			const key = normalizeText(municipality)
			if (!municipalityNames.has(key)) {
				municipalityNames.set(key, municipality)
			}
		}

		const result = [...municipalityNames.values()]
			.sort((left, right) => left.localeCompare(right))
			.map((name) => {
				const municipalityRecords = records.value.filter((record) => normalizeText(record.geographic) === normalizeText(name))
				const usersTagged = (tag: string) => sumTotals(municipalityRecords.filter((record) => record.barangayLpiiTag === tag))
				const lowlandUsers = usersTagged('LOWLAND')
				const uplandUsers = usersTagged('UPLAND')
				const wetlandUsers = usersTagged('WETLAND')

				return {
					name,
					users: sumTotals(municipalityRecords),
					barangays: barangayCountLookup.get(normalizeText(name)) ?? 0,
					lowlandUsers,
					uplandUsers,
					wetlandUsers,
				}
			})

		return result
	})

	const barangays = computed(() => {
		if (!selectedMunicipality.value) return []
		const seen = new Map<string, { name: string; count: number }>()
		for (const record of records.value) {
			if (selectedProvince.value && normalizeText(record.province) !== normalizeText(selectedProvince.value)) continue
			if (normalizeText(record.geographic) !== normalizeText(selectedMunicipality.value)) continue
			const name = record.barangay?.trim()
			if (!name) continue
			const key = normalizeText(name)
			const entry = seen.get(key)
			seen.set(key, entry ? { ...entry, count: entry.count + record.total } : { name, count: record.total })
		}
		return [...seen.values()].sort((left, right) => left.name.localeCompare(right.name))
	})

	// Location filter dropdowns (SearchSelect); '' = all
	const provinceFilterOptions = computed(() => toCountedFilterOptions(provinces.value, 'All provinces'))
	const municipalityFilterOptions = computed(() => toCountedFilterOptions(municipalities.value, 'All municipalities'))
	const barangayFilterOptions = computed(() => toCountedFilterOptions(barangays.value, 'All barangays'))

	const filteredRecords = computed(() => {
		return records.value.filter((record) => {
			const matchesProvince = !selectedProvince.value
				|| normalizeText(record.province) === normalizeText(selectedProvince.value)
			const matchesMunicipality = !selectedMunicipality.value
				|| normalizeText(record.geographic) === normalizeText(selectedMunicipality.value)
			const matchesBarangay = !selectedBarangay.value
				|| normalizeText(record.barangay) === normalizeText(selectedBarangay.value)
			return matchesProvince && matchesMunicipality && matchesBarangay
		})
	})

	const totalUsers = computed(() => sumTotals(filteredRecords.value))
	const selectedLocationLabel = computed(() => {
		if (selectedBarangay.value) return selectedBarangay.value
		if (selectedMunicipality.value) return selectedMunicipality.value
		if (selectedProvince.value) return selectedProvince.value
		return 'All locations'
	})
	const hasLocation = computed(() => filteredRecords.value.length > 0)
	const coordinateCache = new Map<string, MapCoordinates | null>()

	function findProvinceOverride(province?: string | null) {
		const locations = provinceLocationEntries.value
		return locations.find((location) => matchesText(location.province, province)) ?? null
	}

	function findMunicipalityOverride(province?: string | null, municipality?: string | null) {
		const locations = municipalityLocationEntries.value
		const municipalityMatches = locations.filter((location) => matchesText(location.municipality, municipality))
		if (municipalityMatches.length === 0) return null

		if (!province) {
			return municipalityMatches[0] ?? null
		}

		return (
			municipalityMatches.find((location) => !location.province || matchesText(location.province, province))
			?? municipalityMatches[0]
			?? null
		)
	}

	function findBarangayOverride(province?: string | null, municipality?: string | null, barangay?: string | null) {
		const locations = barangayLocationEntries.value
		return locations.find((location) => {
			if (!matchesText(location.barangay, barangay)) return false
			if (location.province && !matchesText(location.province, province)) return false
			if (location.municipality && !matchesText(location.municipality, municipality)) return false
			return true
		}) ?? null
	}

	function clearMarkers() {
		for (const entry of markerEntries.value) {
			entry.marker.remove()
			entry.app.unmount()
		}
		markerEntries.value = []
	}

	async function resolveSelectionCoordinates() {
		if (selectedBarangay.value) {
			const barangayOverride = findBarangayOverride(selectedProvince.value, selectedMunicipality.value, selectedBarangay.value)
			if (barangayOverride) return barangayOverride

			const municipalityOverride = findMunicipalityOverride(selectedProvince.value, selectedMunicipality.value)
			if (municipalityOverride) return municipalityOverride

			const provinceOverride = findProvinceOverride(selectedProvince.value)
			if (provinceOverride) return provinceOverride

			return geocodeMapboxLocation(
				buildLocationQuery([selectedBarangay.value, selectedMunicipality.value, selectedProvince.value]),
				mapboxToken
			)
		}

		if (selectedMunicipality.value) {
			const municipalityListOverride = findAgusanDelSurMunicipalityLocation(selectedMunicipality.value)
			if (municipalityListOverride) return municipalityListOverride

			const municipalityOverride = findMunicipalityOverride(selectedProvince.value, selectedMunicipality.value)
			if (municipalityOverride) return municipalityOverride

			const municipalityOnlyOverride = findMunicipalityOverride(null, selectedMunicipality.value)
			if (municipalityOnlyOverride) return municipalityOnlyOverride

			const provinceOverride = findProvinceOverride(selectedProvince.value)
			if (provinceOverride) return provinceOverride

			return geocodeMapboxLocation(buildLocationQuery([selectedMunicipality.value, selectedProvince.value]), mapboxToken)
		}

		if (selectedProvince.value) {
			const provinceOverride = findProvinceOverride(selectedProvince.value)
			if (provinceOverride) return provinceOverride

			return geocodeMapboxLocation(buildLocationQuery([selectedProvince.value]), mapboxToken)
		}

		return null
	}

	function buildAvatarMarker(group: MunicipalityMarkerGroup, coordinates: MapCoordinates): DirectoryMarkerEntry {
		const mountPoint = document.createElement('div')
		mountPoint.className = 'pointer-events-auto'

		const app = createApp({
			render() {
				const visibleRecords = group.samples.slice(0, 4)
				const hiddenCount = Math.max(group.total - visibleRecords.length, 0)
				return h(
					'div',
					{ class: 'flex flex-col items-center gap-1' },
					[
						h(
							AvatarGroup,
							{ class: 'items-center rounded-full bg-background/90 p-0.5 shadow-lg shadow-black/20 ring-1 ring-black/10 backdrop-blur-sm' },
							{
								default: () => [
									...visibleRecords.map((record) => {
										const displayName = getDisplayName(record)
										const initials = getInitials(displayName)
										const avatarSrc = record.avatarUrl ?? ''

										return h(
											Avatar,
											{ class: ['size-7 border-2 bg-background shadow-sm shadow-black/20', getRoleBorderClass(record.role)] },
											{
												default: () => [
													avatarSrc ? h(AvatarImage, { src: avatarSrc, alt: displayName }) : null,
													h(AvatarFallback, null, { default: () => initials }),
												],
											}
										)
									}),
									hiddenCount > 0
										? h(AvatarGroupCount, { class: 'size-9 text-[10px] font-semibold' }, { default: () => `+${hiddenCount}` })
										: null,
								],
							}
						),
						h(
							'p',
							{ class: 'max-w-28 truncate rounded-full bg-background/85 px-2 py-0.5 text-[10px] font-medium text-muted-foreground shadow-sm ring-1 ring-black/5' },
							group.label
						),
						h(
							'p',
							{ class: 'max-w-28 truncate text-[10px] font-medium text-muted-foreground' },
							`Total User: ${group.total}`
						),
					]
				)
			},
		})

		app.mount(mountPoint)
		const targetMap: any = map.value
		if (!targetMap) {
			throw new Error('Map instance is not ready yet.')
		}

		const marker = new mapboxgl.Marker({ element: mountPoint, anchor: 'center' })
			.setLngLat([coordinates.longitude, coordinates.latitude])
			.addTo(targetMap)

		return {
			marker: {
				remove: () => marker.remove(),
			},
			app: app as unknown as MarkerAppHandle,
		}
	}

	async function fitMapToMarkers(markerCoordinates: MapCoordinates[]) {
		if (!map.value) return

		if (markerCoordinates.length === 0) {
			map.value.flyTo({
				center: [defaultCenter.value.longitude, defaultCenter.value.latitude],
				zoom: 7,
				duration: 800,
			})
			return
		}

		if (markerCoordinates.length === 1) {
			const only = markerCoordinates[0]
			map.value.flyTo({
				center: [only.longitude, only.latitude],
				zoom: 10,
				duration: 900,
			})
			return
		}

		const bounds = new mapboxgl.LngLatBounds(
			[markerCoordinates[0].longitude, markerCoordinates[0].latitude],
			[markerCoordinates[0].longitude, markerCoordinates[0].latitude]
		)

		for (const coordinate of markerCoordinates.slice(1)) {
			bounds.extend([coordinate.longitude, coordinate.latitude])
		}

		map.value.fitBounds(bounds, {
			padding: 80,
			duration: 900,
			maxZoom: 13,
		})
	}

	async function refreshMap() {
		if (!map.value || !isReady.value) return
		isGeocoding.value = true
		geoError.value = null

		try {
			clearMarkers()

			const visibleRecords = filteredRecords.value
			const municipalityGroups = groupRecordsByMunicipality(visibleRecords)
			const resolvedEntries: Array<{
				group: MunicipalityMarkerGroup
				coordinates: MapCoordinates | null
			}> = await Promise.all(
				municipalityGroups.map(async (group) => ({
					group,
					coordinates: await resolveSelectionCoordinatesForGroup(group),
				}))
			)

			const markerCoordinates: MapCoordinates[] = []
			const coordinateUsage = new Map<string, number>()
			for (const entry of resolvedEntries) {
				const baseCoordinates = entry.coordinates ?? createFallbackCoordinates(entry.group.key, markerCoordinates.length)
				const coordinateKey = `${baseCoordinates.latitude.toFixed(5)}:${baseCoordinates.longitude.toFixed(5)}`
				const occurrence = coordinateUsage.get(coordinateKey) ?? 0
				coordinateUsage.set(coordinateKey, occurrence + 1)
				const finalCoordinates = offsetDuplicateCoordinates(baseCoordinates, occurrence)
				markerCoordinates.push(finalCoordinates)
				const markerEntry: DirectoryMarkerEntry = buildAvatarMarker(entry.group, finalCoordinates)
				markerEntries.value.push(markerEntry)
			}

			if (initialLoad.value) {
				initialLoad.value = false
				return
			}

			const selectionCoordinates = await resolveSelectionCoordinates()
			if (selectionCoordinates) {
				const zoom = viewMode.value === 'barangay' ? 14 : 11
				map.value.flyTo({
					center: [selectionCoordinates.longitude, selectionCoordinates.latitude],
					zoom,
					duration: 1000,
				})
				return
			}

			await fitMapToMarkers(markerCoordinates)
		} catch (error) {
			console.error('Failed to refresh geographic map markers:', error)
			geoError.value = 'Unable to load map markers for the selected location.'
		} finally {
			isGeocoding.value = false
		}
	}

	async function resolveSelectionCoordinatesForGroup(group: MunicipalityMarkerGroup) {
		const firstRecord = records.value.find((record) => (getMunicipalityKey(record) || '') === group.key)
			?? records.value.find((record) => matchesText(getMunicipalityLabel(record), group.label))
		if (!firstRecord) return null

		const cacheKey = `municipality:${getMunicipalityKey(firstRecord) || group.key}`
		if (coordinateCache.has(cacheKey)) {
			return coordinateCache.get(cacheKey) ?? null
		}

		const municipalityListOverride = findAgusanDelSurMunicipalityLocation(firstRecord.geographic)
		if (municipalityListOverride) {
			coordinateCache.set(cacheKey, municipalityListOverride)
			return municipalityListOverride
		}

		const municipalityOverride = findMunicipalityOverride(firstRecord.province, firstRecord.geographic)
		if (municipalityOverride) {
			coordinateCache.set(cacheKey, municipalityOverride)
			return municipalityOverride
		}

		const municipalityOnlyOverride = findMunicipalityOverride(null, firstRecord.geographic)
		if (municipalityOnlyOverride) {
			coordinateCache.set(cacheKey, municipalityOnlyOverride)
			return municipalityOnlyOverride
		}

		const provinceOverride = findProvinceOverride(firstRecord.province)
		if (provinceOverride) {
			coordinateCache.set(cacheKey, provinceOverride)
			return provinceOverride
		}

		const query = buildLocationQuery([
			firstRecord.geographic,
			firstRecord.province,
			firstRecord.region,
		])
		const coordinates = query ? await geocodeMapboxLocation(query, mapboxToken) : null
		coordinateCache.set(cacheKey, coordinates)
		return coordinates
	}

	function initializeMap() {
		if (!mapContainer.value || !mapboxToken || map.value) return

		mapboxgl.accessToken = mapboxToken
		map.value = new mapboxgl.Map({
			container: mapContainer.value,
			style: mapStyle.value,
			center: [defaultCenter.value.longitude, defaultCenter.value.latitude],
			zoom: 8,
		})

		window.requestAnimationFrame(() => {
			isReady.value = true
			void refreshMap()
		})
	}

	async function loadAllProfiles(forceRefresh = false) {
		try {
			if (forceRefresh) {
				removePersistentCacheValue(GEOGRAPHIC_PROFILES_CACHE_KEY)
			}
			const profiles = await getOrSetPersistentCache(GEOGRAPHIC_PROFILES_CACHE_KEY, GEOGRAPHIC_CACHE_TTL_MS, async () => {
				return userAccountService.fetchProfileLocations(forceRefresh)
			})
			records.value = profiles
		} catch (error) {
			console.error('Failed to load profiles for geographic map:', error)
			geoError.value = 'Unable to load users for the geographic map.'
			records.value = []
		}
	}

	async function loadMunicipalityBarangayCounts() {
		try {
			const counts = await getOrSetPersistentCache(GEOGRAPHIC_PSGC_CACHE_KEY, GEOGRAPHIC_CACHE_TTL_MS, async () => {
				const provinces = await getAllProvinces()
				const province = provinces.find((entry: { name?: string; code?: string }) => normalizeText(entry.name) === normalizeText('Agusan del Sur'))

				if (!province?.code) {
					return []
				}

				const municipalitiesFromPsgc = await getCities(province.code)
				psgcMunicipalityEntries.value = municipalitiesFromPsgc
					.map((municipality: { name?: string; code?: string }) => ({
						name: municipality.name?.trim() ?? '',
						code: municipality.code?.trim() ?? '',
					}))
					.filter((municipality: { name: string; code: string }) => Boolean(municipality.name) && Boolean(municipality.code))
				const municipalityCounts = await Promise.all(
					municipalitiesFromPsgc.map(async (municipality: { name?: string; code?: string }) => {
						if (!municipality.code || !municipality.name) {
							return null
						}

						const barangays = await getBarangays(municipality.code)
						return {
							name: municipality.name.trim(),
							barangays: barangays.length,
						}
					})
				)

				return municipalityCounts.filter((value): value is MunicipalityBarangayCount => Boolean(value))
			})

			psgcMunicipalityBarangayCounts.value = counts
		} catch (error) {
			console.error('Failed to load PSGC municipality barangay counts:', error)
		}
	}

	async function refreshRecords() {
		const shouldShowLoading = cachedProfiles === null || cachedMunicipalityCounts === null
		isRecordsLoading.value = shouldShowLoading
		try {
			await Promise.all([
			loadAllProfiles(true),
			loadMunicipalityBarangayCounts(),
			])
		} finally {
			isRecordsLoading.value = false
		}
	}

	watch(
		() => [mapContainer.value, mapboxToken, mapStyle.value],
		() => {
			if (!mapContainer.value || !mapboxToken) return
			if (!map.value) {
				initializeMap()
				return
			}
			if (mapStyle.value) {
				map.value.setStyle(mapStyle.value)
			}
		},
		{ immediate: true }
	)

	watch(filteredRecords, () => {
		void refreshMap()
	}, { deep: true })

	watch([viewMode, selectedMunicipality, selectedBarangay], () => {
		void refreshMap()
	})

	watch(selectedProvince, () => {
		selectedMunicipality.value = ''
		selectedBarangay.value = ''
	})

	watch(selectedMunicipality, () => {
		selectedBarangay.value = ''
	})

	watch(viewMode, (newMode) => {
		if (newMode === 'all') {
			selectedMunicipality.value = ''
			selectedBarangay.value = ''
		}
		if (newMode === 'municipalities') {
			selectedBarangay.value = ''
		}
	})

	onMounted(async () => {
		await refreshRecords()
		await nextTick()
		initializeMap()
	})

	onBeforeUnmount(() => {
		clearMarkers()
		map.value?.remove()
		map.value = null
	})

	function selectMunicipality(name: string) {
		selectedProvince.value = 'Agusan del Sur'
		selectedMunicipality.value = name
	}

	return {
		mapContainer,
		mapboxToken,
		viewMode,
		selectedProvince,
		selectedMunicipality,
		selectedBarangay,
		provinces,
		municipalities,
		municipalityRows,
		barangays,
		provinceFilterOptions,
		municipalityFilterOptions,
		barangayFilterOptions,
		filteredRecords,
		totalUsers,
		selectedLocationLabel,
		hasLocation,
		selectMunicipality,
		refreshRecords,
		refreshPsgcMunicipalityCounts: loadMunicipalityBarangayCounts,
		isLoading: computed(() => isRecordsLoading.value || isGeocoding.value),
		geoError,
		defaultProvinceLocations: DEFAULT_PROVINCE_LOCATIONS,
		defaultMunicipalityLocations: DEFAULT_MUNICIPALITY_LOCATIONS,
		defaultBarangayLocations: DEFAULT_BARANGAY_LOCATIONS,
	}
}