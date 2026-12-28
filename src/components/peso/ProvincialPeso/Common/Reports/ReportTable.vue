<script setup lang="ts">
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatReportCell, reportAlignClass } from '@/helpers/peso/reportExportHelper'
import type { ReportTableData } from '@/types/peso/reports'

/** One table of a generated report; `rows` are the ones shown on screen */
defineProps<{
  table: ReportTableData
  rows: ReportTableData['rows']
}>()
</script>

<template>
  <Table class="table-stack">
    <TableHeader>
      <TableRow>
        <TableHead v-for="column in table.columns" :key="column.key" :class="reportAlignClass(column)">
          {{ column.label }}
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="(row, index) in rows" :key="index">
        <TableCell v-for="(column, c) in table.columns" :key="column.key" :data-label="c > 0 ? column.label : undefined" :class="reportAlignClass(column)">
          {{ formatReportCell(row[column.key], column) }}
        </TableCell>
      </TableRow>
      <TableRow v-if="table.totals" class="bg-muted/50 font-semibold">
        <TableCell v-for="(column, c) in table.columns" :key="column.key" :data-label="c > 0 ? column.label : undefined" :class="reportAlignClass(column)">
          {{ formatReportCell(table.totals[column.key], column) }}
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
