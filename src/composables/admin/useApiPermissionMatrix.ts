import { computed, ref, type Ref } from 'vue'
import { allowedMethods, permissionKey } from '@/helpers/admin/apiKeyHelper'
import { API_METHODS, type ApiMethod, type ApiResource } from '@/types/admin/apiKeys'

type CheckState = boolean | 'indeterminate'

/**
 * The grid of tables × HTTP methods an API key may call. `selected` holds permission keys
 * (schema.table:METHOD); every change goes through `emitChange` so the parent owns the value.
 */
export function useApiPermissionMatrix(
  catalog: Ref<ApiResource[]>,
  selected: Ref<string[]>,
  emitChange: (value: string[]) => void
) {
  const search = ref('')
  const schemaFilter = ref('ALL')
  const onlyGranted = ref(false)

  const selectedSet = computed(() => new Set(selected.value))

  const schemaOptions = computed(() => [
    { value: 'ALL', label: 'All schemas' },
    ...[...new Set(catalog.value.map((resource) => resource.schema_name))].map((schema) => ({ value: schema, label: schema })),
  ])

  const rows = computed(() => {
    const text = search.value.trim().toLowerCase()
    return catalog.value
      .filter((resource) => schemaFilter.value === 'ALL' || resource.schema_name === schemaFilter.value)
      .filter((resource) => !text || `${resource.schema_name}.${resource.table_name}`.includes(text))
      .map((resource) => {
        const allowed = allowedMethods(resource)
        const cells = API_METHODS.map((method) => {
          const key = permissionKey(resource.schema_name, resource.table_name, method)
          return { method, key, allowed: allowed.includes(method), checked: selectedSet.value.has(key) }
        })
        return { resource, name: `${resource.schema_name}.${resource.table_name}`, cells }
      })
      .filter((row) => !onlyGranted.value || row.cells.some((cell) => cell.checked))
  })

  function stateOf(keys: string[]): CheckState {
    if (!keys.length) return false
    const count = keys.filter((key) => selectedSet.value.has(key)).length
    return count === 0 ? false : count === keys.length ? true : 'indeterminate'
  }

  function setMany(keys: string[], on: boolean) {
    const next = new Set(selected.value)
    for (const key of keys) {
      if (on) next.add(key)
      else next.delete(key)
    }
    emitChange([...next])
  }

  const columnKeys = (method: ApiMethod) =>
    rows.value.flatMap((row) => row.cells.filter((cell) => cell.method === method && cell.allowed).map((cell) => cell.key))

  const columnStates = computed(() =>
    Object.fromEntries(API_METHODS.map((method) => [method, stateOf(columnKeys(method))])) as Record<ApiMethod, CheckState>
  )

  function toggleCell(key: string, value: CheckState) {
    setMany([key], value === true)
  }

  function toggleColumn(method: ApiMethod, value: CheckState) {
    setMany(columnKeys(method), value === true)
  }

  function rowState(row: (typeof rows.value)[number]): CheckState {
    return stateOf(row.cells.filter((cell) => cell.allowed).map((cell) => cell.key))
  }

  function toggleRow(row: (typeof rows.value)[number], value: CheckState) {
    setMany(row.cells.filter((cell) => cell.allowed).map((cell) => cell.key), value === true)
  }

  function onSchemaFilterChange(value: unknown) {
    schemaFilter.value = String(value ?? 'ALL')
  }

  return {
    methods: API_METHODS,
    search,
    schemaFilter,
    schemaOptions,
    onlyGranted,
    rows,
    columnStates,
    grantedCount: computed(() => selected.value.length),
    toggleCell,
    toggleColumn,
    rowState,
    toggleRow,
    onSchemaFilterChange,
  }
}
