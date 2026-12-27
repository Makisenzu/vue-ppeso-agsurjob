import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import { getAllCities } from '@/helpers/common/psgcHelpers'
import { referenceListService } from '@/services/common/referenceListService'
import { skillCatalogService } from '@/services/common/skillCatalogService'
import type { NamedListRow, PlaceRow } from '@/types/common/referenceList'
import type { SkillListRow } from '@/types/common/skillCatalog'

type LazyList<T> = { rows: T[]; isLoading: boolean }

/**
 * Lists of the NSRP work and job preference fields. Fixed reference lists (a few hundred names; 1,600 towns, cached
 * in the browser), so each loads whole, once per session, and only on pages with those fields.
 */
export const useJobPreferenceListStore = defineStore('jobPreferenceList', () => {
  const occupations = shallowReactive<LazyList<NamedListRow>>({ rows: [], isLoading: false })
  const languages = shallowReactive<LazyList<NamedListRow>>({ rows: [], isLoading: false })
  const countries = shallowReactive<LazyList<NamedListRow>>({ rows: [], isLoading: false })
  const places = shallowReactive<LazyList<PlaceRow>>({ rows: [], isLoading: false })
  const skills = shallowReactive<LazyList<SkillListRow>>({ rows: [], isLoading: false })

  // Each on its own, so a slow or failed one doesn't hold the others. No toast on failure: the pickers still take
  // typed values, and the next visit tries again.
  async function load<T>(list: LazyList<T>, fetchRows: () => Promise<T[]>) {
    if (list.rows.length > 0 || list.isLoading) return
    list.isLoading = true
    try {
      list.rows = await fetchRows()
    } catch (error) {
      console.error(error)
    } finally {
      list.isLoading = false
    }
  }

  function loadLists() {
    void load(occupations, () => referenceListService.fetchNamedList('occupations'))
    void load(languages, () => referenceListService.fetchNamedList('languages'))
    void load(countries, () => referenceListService.fetchNamedList('countries'))
    void load(places, getAllCities)
  }

  const loadSkills = () => void load(skills, () => skillCatalogService.fetchList())

  return { occupations, languages, countries, places, skills, loadLists, loadSkills }
})
