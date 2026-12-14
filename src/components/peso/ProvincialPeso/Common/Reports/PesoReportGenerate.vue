<script setup lang="ts">
import { AlertCircle, FileBarChart, FileDown, FileSpreadsheet, Loader2, Play } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import SearchSelect from '@/components/SearchSelect.vue'
import ReportAnalysis from './ReportAnalysis.vue'
import { usePesoReportGenerate } from '@/composables/peso/usePesoReportGenerate'
import { formatReportCell, reportAlignClass } from '@/helpers/peso/reportExportHelper'

// Shared by Provincial and Municipal PESO: one report from the catalog (reportCatalog.ts)
const {
  report,
  usesDateRange,
  isMunicipal,
  filters,
  today,
  municipalityOptions,
  dateError,
  result,
  heading,
  previewRows,
  hiddenRowCount,
  isGenerating,
  loadError,
  exporting,
  generate,
  downloadExcel,
  downloadPdf,
  catalogRoute,
} = usePesoReportGenerate()
</script>

<template>
  <div class="flex flex-col gap-6 pb-12">
    <Empty v-if="!report" class="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileBarChart />
        </EmptyMedia>
        <EmptyTitle>Report not found</EmptyTitle>
        <EmptyDescription>It may have been removed.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" as-child>
          <AppLink :to="catalogRoute">Back to Reports</AppLink>
        </Button>
      </EmptyContent>
    </Empty>

    <template v-else>
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl text-foreground">{{ report.title }}</h1>
        <p class="text-sm text-muted-foreground">{{ report.description }}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report options</CardTitle>
          <CardDescription>
            {{ isMunicipal ? 'Your municipality only.' : 'The whole province or one municipality.' }}
          </CardDescription>
        </CardHeader>
        <CardContent class="space-y-4">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <template v-if="usesDateRange">
              <div class="space-y-2">
                <Label for="reportFrom">From</Label>
                <Input id="reportFrom" v-model="filters.dateFrom" type="date" :max="filters.dateTo || today" :aria-invalid="!!dateError" />
              </div>
              <div class="space-y-2">
                <Label for="reportTo">To</Label>
                <Input id="reportTo" v-model="filters.dateTo" type="date" :min="filters.dateFrom" :max="today" :aria-invalid="!!dateError" />
              </div>
            </template>
            <div v-if="!isMunicipal" class="space-y-2">
              <Label>Municipality</Label>
              <SearchSelect
                v-model="filters.municipality"
                :options="municipalityOptions"
                search-placeholder="Search municipality..."
                class="w-full"
                aria-label="Municipality"
              />
            </div>
          </div>
          <p v-if="dateError" class="text-sm text-destructive">{{ dateError }}</p>
          <div class="flex flex-wrap gap-2">
            <Button class="cursor-pointer gap-2" :disabled="isGenerating || !!dateError" @click="generate">
              <Loader2 v-if="isGenerating" class="size-4 animate-spin" />
              <Play v-else class="size-4" />
              {{ isGenerating ? 'Generating...' : 'Generate report' }}
            </Button>
            <Button variant="outline" class="cursor-pointer gap-2" :disabled="!result || !!exporting" @click="downloadExcel">
              <Loader2 v-if="exporting === 'excel'" class="size-4 animate-spin" />
              <FileSpreadsheet v-else class="size-4" />
              Download Excel
            </Button>
            <Button variant="outline" class="cursor-pointer gap-2" :disabled="!result || !!exporting" @click="downloadPdf">
              <Loader2 v-if="exporting === 'pdf'" class="size-4 animate-spin" />
              <FileDown v-else class="size-4" />
              Download PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      <Alert v-if="loadError" variant="destructive">
        <AlertCircle />
        <AlertTitle>Couldn't generate the report</AlertTitle>
        <AlertDescription>{{ loadError }}</AlertDescription>
      </Alert>

      <Card v-if="isGenerating" class="gap-3 p-4">
        <Skeleton class="h-5 w-1/3" />
        <Skeleton v-for="n in 6" :key="n" class="h-8 w-full" />
      </Card>

      <template v-else-if="result && heading">
        <ReportAnalysis v-if="result.analysis" :analysis="result.analysis" />

        <!-- The generated report, the same rows as the downloads. Read-only output with no row actions, so it is
             exempt from the SwipeRow mobile cards (DESIGN.md 13.2): on mobile the table scrolls sideways -->
        <Card class="gap-0 py-0">
          <CardHeader class="border-b p-4">
            <CardTitle>{{ heading.title }}</CardTitle>
            <CardDescription class="space-y-0.5">
              <span class="block">{{ heading.coverage }}</span>
              <span v-if="heading.period" class="block">Period: {{ heading.period }}</span>
              <span class="block">Generated: {{ heading.generatedAt }}</span>
            </CardDescription>
          </CardHeader>
          <CardContent class="p-0">
            <Empty v-if="result.rows.length === 0" class="py-10">
              <EmptyHeader>
                <EmptyTitle>No data for these options</EmptyTitle>
                <EmptyDescription>Try a longer period{{ isMunicipal ? '' : ' or another municipality' }}.</EmptyDescription>
              </EmptyHeader>
            </Empty>
            <div v-else class="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead v-for="column in result.columns" :key="column.key" :class="reportAlignClass(column)">
                      {{ column.label }}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="(row, index) in previewRows" :key="index">
                    <TableCell v-for="column in result.columns" :key="column.key" :class="reportAlignClass(column)">
                      {{ formatReportCell(row[column.key], column) }}
                    </TableCell>
                  </TableRow>
                  <TableRow v-if="result.totals" class="bg-muted/50 font-semibold">
                    <TableCell v-for="column in result.columns" :key="column.key" :class="reportAlignClass(column)">
                      {{ formatReportCell(result.totals[column.key], column) }}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            <p v-if="hiddenRowCount" class="border-t px-4 py-3 text-xs text-muted-foreground">
              Showing the first {{ previewRows.length.toLocaleString() }} rows. The downloads include all
              {{ (previewRows.length + hiddenRowCount).toLocaleString() }}.
            </p>
            <ul v-if="result.notes?.length" class="space-y-1 border-t px-4 py-3 text-xs text-muted-foreground">
              <li v-for="note in result.notes" :key="note">{{ note }}</li>
            </ul>
          </CardContent>
        </Card>
      </template>
    </template>
  </div>
</template>
