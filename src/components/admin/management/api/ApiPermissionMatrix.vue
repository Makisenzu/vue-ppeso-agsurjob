<script setup lang="ts">
import { toRef } from 'vue'
import { Search } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import SearchSelect from '@/components/SearchSelect.vue'
import { useApiPermissionMatrix } from '@/composables/admin/useApiPermissionMatrix'
import { getApiMethodBadgeClass } from '@/helpers/admin/apiKeyHelper'
import type { ApiResource } from '@/types/admin/apiKeys'

const props = defineProps<{
  catalog: ApiResource[]
  modelValue: string[]
  disabled?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string[]): void }>()

const {
  methods,
  search,
  schemaFilter,
  schemaOptions,
  onlyGranted,
  rows,
  columnStates,
  grantedCount,
  toggleCell,
  toggleColumn,
  rowState,
  toggleRow,
  onSchemaFilterChange,
} = useApiPermissionMatrix(toRef(props, 'catalog'), toRef(props, 'modelValue'), (value) => emit('update:modelValue', value))
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div class="relative w-full sm:max-w-xs">
        <Search class="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="search" placeholder="Search tables" class="pl-8" aria-label="Search tables" />
      </div>
      <SearchSelect
        :model-value="schemaFilter"
        :options="schemaOptions"
        class="w-full sm:w-48"
        aria-label="Schema"
        @update:model-value="onSchemaFilterChange"
      />
      <div class="flex items-center gap-2 sm:ml-auto">
        <Switch id="api-only-granted" v-model="onlyGranted" />
        <Label for="api-only-granted" class="text-sm font-normal">Granted only</Label>
      </div>
    </div>

    <p class="text-xs text-muted-foreground">{{ grantedCount }} endpoint{{ grantedCount === 1 ? '' : 's' }} granted</p>

    <div class="max-h-[32rem] overflow-auto rounded-md border bg-card">
      <Table>
        <TableHeader class="sticky top-0 z-10 bg-card">
          <TableRow>
            <TableHead class="text-left">Table</TableHead>
            <TableHead v-for="method in methods" :key="method" class="text-center">
              <div class="flex flex-col items-center gap-1.5 py-1">
                <Badge variant="outline" :class="getApiMethodBadgeClass(method)">{{ method }}</Badge>
                <Checkbox
                  :model-value="columnStates[method]"
                  :disabled="disabled || !rows.length"
                  :aria-label="`${method} on every table shown`"
                  @update:model-value="(value) => toggleColumn(method, value)"
                />
              </div>
            </TableHead>
            <TableHead class="text-center">All</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-if="!rows.length">
            <TableCell :colspan="methods.length + 2" class="py-8 text-center text-sm text-muted-foreground">No tables match.</TableCell>
          </TableRow>
          <TableRow v-for="row in rows" :key="row.name">
            <TableCell class="text-left">
              <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                <span class="font-mono text-xs">{{ row.name }}</span>
                <Badge v-if="row.resource.has_personal_data" variant="outline" class="border-amber-500/40 text-[10px] text-amber-700 dark:text-amber-400">
                  Personal data
                </Badge>
                <Badge v-if="row.resource.read_only" variant="secondary" class="text-[10px]">Read-only</Badge>
              </div>
            </TableCell>
            <TableCell v-for="cell in row.cells" :key="cell.key" class="text-center">
              <Checkbox
                v-if="cell.allowed"
                :model-value="cell.checked"
                :disabled="disabled"
                :aria-label="`${cell.method} ${row.name}`"
                class="mx-auto"
                @update:model-value="(value) => toggleCell(cell.key, value)"
              />
              <span v-else class="text-xs text-muted-foreground" title="Not offered for this table">—</span>
            </TableCell>
            <TableCell class="text-center">
              <Checkbox
                :model-value="rowState(row)"
                :disabled="disabled"
                :aria-label="`Every method on ${row.name}`"
                class="mx-auto"
                @update:model-value="(value) => toggleRow(row, value)"
              />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>
