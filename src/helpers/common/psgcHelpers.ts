import psgcApi from '@/services/common/psgc'
import { getOrSetPersistentCache } from '@/helpers/common/persistentCache'
import { repairPlaceName } from '@/helpers/common/placeNameHelper'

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

/** Cities / municipalities of a region with no provinces (NCR) */
export const getRegionCities = async (regionCode: string) => {
  return loadPlaces(`/regions/${regionCode}/cities-municipalities/`)
}

export const getBarangays = async (cityCode: string) => {
  return loadPlaces(`/cities-municipalities/${cityCode}/barangays/`)
}