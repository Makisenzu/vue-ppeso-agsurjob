import { ref, type Ref } from 'vue'
import { userAccountService } from '@/services/admin/userAccountService'
import { getAllProvinces, getCities, getBarangays } from '@/helpers/common/psgcHelpers'
import { getOrSetPersistentCache, getPersistentCacheValue, removePersistentCacheValue } from '@/helpers/common/persistentCache'

function normalizeText(value?: string | null) {
  return value?.trim().toLowerCase() ?? ''
}

function normalizeGeographicLabel(value?: string | null) {
  const normalized = normalizeText(value)
  return normalized
    .replace(/^city of\s+/i, '')
    .replace(/^municipality of\s+/i, '')
    .replace(/^municipality\s+/i, '')
    .replace(/^city\s+/i, '')
    .replace(/\s+city$/i, '')
    .trim()
}

function matchesGeographicLabel(left?: string | null, right?: string | null) {
  const leftNormalized = normalizeGeographicLabel(left)
  const rightNormalized = normalizeGeographicLabel(right)
  return leftNormalized === rightNormalized
}

type BarangayRow = {
  name: string
  users: number
}

const MUNICIPALITY_CACHE_TTL_MS = 1000 * 60 * 15

function getMunicipalityCacheKey(municipalityName: string) {
  return `geographic:municipality:${normalizeText(municipalityName)}`
}

export function useMunicipalityData(initialMunicipality?: string) {
  const municipality = ref(initialMunicipality ?? '')
  const isLoading = ref(false)
  const barangayRows = ref<BarangayRow[]>([])

  async function loadData(name?: string, options?: { forceRefresh?: boolean }) {
    const municipalityName = (name ?? municipality.value) || ''
    if (!municipalityName) {
      barangayRows.value = []
      return
    }

    municipality.value = municipalityName
    const cacheKey = getMunicipalityCacheKey(municipalityName)

    if (!options?.forceRefresh) {
      const cachedRows = getPersistentCacheValue<BarangayRow[]>(cacheKey)
      if (cachedRows !== null) {
        barangayRows.value = cachedRows
        isLoading.value = false
        return
      }
    } else {
      removePersistentCacheValue(cacheKey)
    }

    isLoading.value = true
    try {
      // Accounts counted per barangay in the database (migration 161), not every account
      const locations = await userAccountService.fetchProfileLocations(options?.forceRefresh)

      let psgcBarangayNames: string[] = []
      try {
        const provinces = await getAllProvinces()
        const province = provinces.find((p: any) => matchesGeographicLabel(p.name, 'Agusan del Sur'))
        if (province?.code) {
          const cities = await getCities(province.code)
          const municipalityEntry = cities.find((c: any) => matchesGeographicLabel(c.name, municipalityName))
          if (municipalityEntry?.code) {
            const barangays = await getBarangays(municipalityEntry.code)
            psgcBarangayNames = barangays.map((b: any) => b.name?.trim() ?? '').filter(Boolean)
          }
        }
      } catch {
        // fall back to profile data when the PSGC lookup fails
      }

      const counts = new Map<string, number>()

      for (const n of psgcBarangayNames) counts.set(n, 0)
      for (const location of locations) {
        if (normalizeText(location.geographic) !== normalizeText(municipalityName)) continue
        const b = location.barangay?.trim() || 'Unknown'
        counts.set(b, (counts.get(b) ?? 0) + location.total)
      }

      const nextRows = Array.from(counts.entries())
        .map(([name, users]) => ({
          name,
          users,
        }))
        .sort((a, b) => a.name.localeCompare(b.name))

      await getOrSetPersistentCache(cacheKey, MUNICIPALITY_CACHE_TTL_MS, async () => nextRows)
      barangayRows.value = nextRows
    } finally {
      isLoading.value = false
    }
  }

  return {
    municipality: municipality as Ref<string>,
    barangayRows,
    isLoading,
    loadData,
  }
}
