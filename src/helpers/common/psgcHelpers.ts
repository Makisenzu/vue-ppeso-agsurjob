import psgcApi from '@/services/common/psgc'
import { getOrSetPersistentCache } from '@/helpers/common/persistentCache'
import { repairPlaceName } from '@/helpers/common/placeNameHelper'
import type { PlaceRow } from '@/types/common/referenceList'

const PSGC_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30

function buildPsgcCacheKey(endpoint: string) {
  return `psgc:${endpoint}`
}

/** Names are repaired on every read, so lists already cached in a browser come out right too */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function loadPlaces(endpoint: string): Promise<any[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const places: any[] = await getOrSetPersistentCache(buildPsgcCacheKey(endpoint), PSGC_CACHE_TTL_MS, async () => {
    const { data } = await psgcApi.get(endpoint)
    return data.data || []
  })
  return places.map((place) => ({ ...place, name: repairPlaceName(place.name ?? '') }))
}

export const getRegions = async () => {
  return loadPlaces('/regions/')
}

export const getAllProvinces = async () => {
  return loadPlaces('/provinces/')
}

export const getProvinces = async (regionCode: string) => {
  return loadPlaces(`/regions/${regionCode}/provinces/`)
}

export const getCities = async (provinceCode: string) => {
  return loadPlaces(`/provinces/${provinceCode}/cities-municipalities/`)
}

/** PSGC lists these under the wrong province */
function provinceOf(place: { code: string; province: string }): string {
  if (place.code.startsWith('13')) return 'Metro Manila'
  return place.code.startsWith('09901') ? 'Basilan' : repairPlaceName(place.province ?? '').trim()
}

/** Every city and municipality of the country with its province, in one call (kept small in the browser cache) */
export const getAllCities = async (): Promise<PlaceRow[]> => {
  return getOrSetPersistentCache(buildPsgcCacheKey('all-cities'), PSGC_CACHE_TTL_MS, async () => {
    const { data } = await psgcApi.get('/cities-municipalities', { timeout: 20000 })
    return ((data.data ?? []) as { code: string; name: string; type: string; province: string }[])
      // Leaves out Manila's districts and the BARMM barangay clusters
      .filter((place) => place.type === 'City' || place.type === 'Mun')
      .map((place) => ({ name: repairPlaceName(place.name).trim(), province: provinceOf(place) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })
}

/** Cities / municipalities of a region with no provinces (NCR) */
export const getRegionCities = async (regionCode: string) => {
  return loadPlaces(`/regions/${regionCode}/cities-municipalities/`)
}

export const getBarangays = async (cityCode: string) => {
  return loadPlaces(`/cities-municipalities/${cityCode}/barangays/`)
}