<script setup lang="ts">
import { AlertCircle, ArrowLeft, Loader2 } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import DateInputField from '@/components/DateInputField.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useSkillsTrainingBulkStatus } from '@/composables/peso/provincialPeso/useSkillsTrainingBulkStatus'

// Update Status for the selected participants of a training (a form page, DESIGN.md 5.1). Rendering only.
const {
  training,
  backTo,
  form,
  isLoading,
  loadError,
  participantCount,
  isHired,
  hireError,
  applyFill,
  completionOptions,
  employmentOptions,
  todayMax,
  isSaving,
  goBack,
  save,
} = useSkillsTrainingBulkStatus()
</script>

<template>
  <div class="mx-auto w-full max-w-3xl min-w-0 space-y-6 pb-12">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        Back to Training Details
      </AppLink>
    </Button>

    <header class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Update Status</h1>
      <p class="text-sm text-muted-foreground">
        <template v-if="isLoading">Loading the selected participants...</template>
        <template v-else>
          {{ participantCount.toLocaleString() }} participant{{ participantCount === 1 ? '' : 's' }}<template v-if="training">
            · {{ training.title }}</template
          >
        </template>
      </p>
    </header>

    <Alert v-if="loadError" variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn't open the selected participants</AlertTitle>
      <AlertDescription>{{ loadError }}</AlertDescription>
    </Alert>

    <div v-if="isLoading" class="space-y-4">
      <Skeleton class="h-32 w-full" />
      <Skeleton class="h-48 w-full" />
    </div>

    <form v-else-if="participantCount > 0" class="space-y-6" novalidate @submit.prevent="save">
      <!-- ─── The statuses ─── -->
      <Card>
        <CardHeader>
          <CardTitle class="text-base">Status</CardTitle>
          <CardDescription>"No change" keeps what each one has.</CardDescription>
        </CardHeader>
        <CardContent class="grid gap-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="grid min-w-0 content-start gap-2">
              <Label for="bulk-completion">Completion</Label>
              <SearchSelect id="bulk-completion" v-model="form.values.completionStatus" :options="completionOptions" class="w-full min-w-0" />
            </div>
            <div class="grid min-w-0 content-start gap-2">
              <Label for="bulk-status">Current status</Label>
              <SearchSelect id="bulk-status" v-model="form.values.employmentStatus" :options="employmentOptions" class="w-full min-w-0" />
            </div>
          </div>

          <div class="grid gap-2">
            <Label for="bulk-remarks">Remarks <span class="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="bulk-remarks" v-model="form.values.remarks" rows="3" maxlength="500" :aria-invalid="!!form.errors.remarks" />
            <p v-if="form.errors.remarks" class="text-sm text-destructive">{{ form.errors.remarks }}</p>
            <p v-else class="text-xs text-muted-foreground">Leave blank to keep each one's own remarks.</p>
          </div>
        </CardContent>
      </Card>

      <!-- ─── Hired: each one's own company and date hired ─── -->
      <Card v-if="isHired">
        <CardHeader>
          <CardTitle class="text-base">Company and Date Hired</CardTitle>
          <CardDescription>Same for everyone? Fill it once, then edit any that differ.</CardDescription>
        </CardHeader>
        <CardContent class="grid gap-4">
          <div class="grid gap-2 rounded-md border bg-muted/30 p-3 sm:grid-cols-[1fr_11rem_auto]">
            <Input v-model="form.fillCompany" maxlength="150" placeholder="Company" aria-label="Company for all" />
            <DateInputField v-model="form.fillDateHired" :max="todayMax" placeholder="MM/DD/YYYY" class="w-full min-w-0" aria-label="Date hired for all" />
            <Button type="button" variant="outline" class="cursor-pointer" :disabled="!form.fillCompany.trim() && !form.fillDateHired" @click="applyFill">
              Apply to all
            </Button>
          </div>

          <ul class="divide-y rounded-md border">
            <li
              v-for="row in form.values.hires"
              :key="row.id"
              class="grid gap-2 p-3 md:grid-cols-[minmax(0,14rem)_1fr_11rem] md:items-start md:gap-3"
            >
              <p class="truncate text-sm font-medium md:pt-2" :title="row.name">{{ row.name }}</p>
              <div class="grid min-w-0 content-start gap-1">
                <Input
                  v-model="row.employerName"
                  maxlength="150"
                  placeholder="Company that hired them"
                  :aria-label="`Company that hired ${row.name}`"
                  :aria-invalid="!!hireError(row.id)?.employerName"
                />
                <p v-if="hireError(row.id)?.employerName" class="text-xs text-destructive">{{ hireError(row.id)?.employerName }}</p>
              </div>
              <div class="grid min-w-0 content-start gap-1">
                <DateInputField
                  v-model="row.dateHired"
                  :max="todayMax"
                  placeholder="MM/DD/YYYY"
                  class="w-full min-w-0"
                  :aria-label="`Date ${row.name} was hired`"
                  :aria-invalid="!!hireError(row.id)?.dateHired"
                />
                <p v-if="hireError(row.id)?.dateHired" class="text-xs text-destructive">{{ hireError(row.id)?.dateHired }}</p>
              </div>
            </li>
          </ul>
        </CardContent>
      </Card>

      <p v-if="form.errors.general" class="text-sm text-destructive">{{ form.errors.general }}</p>
      <p v-else-if="form.errors.hires" class="text-sm text-destructive">Enter the company for each one hired.</p>

      <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" class="cursor-pointer" :disabled="isSaving" @click="goBack">Cancel</Button>
        <Button type="submit" class="cursor-pointer" :disabled="isSaving">
          <Loader2 v-if="isSaving" class="size-4 animate-spin" />
          {{ isSaving ? 'Saving...' : `Update ${participantCount.toLocaleString()} Participant${participantCount === 1 ? '' : 's'}` }}
        </Button>
      </div>
    </form>
  </div>
</template>
