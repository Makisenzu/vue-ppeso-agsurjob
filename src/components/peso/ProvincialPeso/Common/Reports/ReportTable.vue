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
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead v-for="column in table.columns" :key="column.key" :class="reportAlignClass(column)">
          {{ column.label }}
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="(row, index) in rows" :key="index">
        <TableCell v-for="column in table.columns" :key="column.key" :class="reportAlignClass(column)">
          {{ formatReportCell(row[column.key], column) }}
        </TableCell>
      </TableRow>
      <TableRow v-if="table.totals" class="bg-muted/50 font-semibold">
        <TableCell v-for="column in table.columns" :key="column.key" :class="reportAlignClass(column)">
          {{ formatReportCell(table.totals[column.key], column) }}
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
