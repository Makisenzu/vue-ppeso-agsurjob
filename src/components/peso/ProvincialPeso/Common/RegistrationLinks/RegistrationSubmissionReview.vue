<script setup lang="ts">
import { AlertTriangle, ArrowLeft, CheckCircle2, ExternalLink, Link2, Loader2, RotateCcw, UserPlus, XCircle } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import RegistrationSubmissionSummary from './RegistrationSubmissionSummary.vue'
import { useRegistrationSubmissionReview } from '@/composables/peso/useRegistrationSubmissionReview'

const {
  submission,
  isLoading,
  loadError,
  sections,
  isPending,
  duplicateMatch,
  isSamePerson,
  isCheckingDuplicates,
  elsewhereTowns,
  referredPrograms,
  documentsSubmitted,
  assessedByName,
  assessmentDate,
  todayMax,
  programOptions,
  documentOptions,
  toggleProgram,
  toggleDocument,
  isSaving,
  acceptAsNew,
  acceptAsExisting,
  acceptAsRegisteredElsewhere,
  reject,
  reopen,
  openRecord,
  backToForms,
  fullName,
  statusLabel,
  statusBadge,
  formatDate,
  formatDateTime,
} = useRegistrationSubmissionReview()
</script>

<template>
  <div class="flex flex-col gap-6 pb-16">
    <div>
      <Button variant="ghost" size="sm" class="-ml-2 cursor-pointer" @click="backToForms">
        <ArrowLeft class="size-4 shrink-0" />
        Submitted Forms
      </Button>
    </div>

    <div v-if="isLoading" class="flex flex-col gap-4">
      <Skeleton class="h-9 w-72" />
      <Skeleton class="h-64 w-full rounded-xl" />
    </div>

    <Empty v-else-if="loadError || !submission" class="border">
      <EmptyHeader>
        <EmptyTitle>Form not found</EmptyTitle>
        <EmptyDescription>{{ loadError }}</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div class="space-y-1">
          <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ fullName(submission) }}</h1>
          <p class="text-sm text-muted-foreground">
            {{ submission.registration_links?.label }} · Sent {{ formatDateTime(submission.submitted_at) }}
          </p>
        </div>
        <Badge variant="outline" :class="['self-start', statusBadge[submission.status]]">{{ statusLabel[submission.status] }}</Badge>
      </div>

      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div class="lg:col-span-7 xl:col-span-8">
          <RegistrationSubmissionSummary :sections="sections" />
        </div>

        <div class="flex flex-col gap-4 lg:sticky lg:top-20 lg:col-span-5 xl:col-span-4">
          <!-- Reviewed already -->
          <Card v-if="!isPending" class="gap-3">
            <CardContent class="flex flex-col gap-3 text-sm">
              <p v-if="submission.status === 'accepted'">
                Accepted {{ formatDateTime(submission.reviewed_at) }}.
              </p>
              <p v-else>Rejected {{ formatDateTime(submission.reviewed_at) }}. It is not in the registry.</p>
              <Button
                v-if="submission.status === 'accepted' && submission.applicant_id"
                class="cursor-pointer"
                @click="openRecord(submission.applicant_id)"
              >
                <ExternalLink class="size-4 shrink-0" />
                Open Registry Record
              </Button>
              <Button
                v-if="submission.status === 'rejected'"
                variant="outline"
                class="cursor-pointer"
                :disabled="isSaving"
                @click="reopen"
              >
                <RotateCcw class="size-4 shrink-0" />
                Back to Review
              </Button>
            </CardContent>
          </Card>

          <template v-else>
            <!-- Already in the registry? -->
            <Skeleton v-if="isCheckingDuplicates" class="h-24 w-full rounded-xl" />
            <Alert v-else-if="elsewhereTowns" class="border-warning/40 bg-warning/10 *:[svg]:text-warning">
              <AlertTriangle />
              <AlertTitle>Already in the registry</AlertTitle>
              <AlertDescription class="flex flex-col gap-2">
                <p>Registered by another office ({{ elsewhereTowns }}). Using that record adds them to your jobseekers.</p>
                <div class="flex flex-wrap gap-2">
                  <Button size="sm" class="cursor-pointer" :disabled="isSaving" @click="acceptAsRegisteredElsewhere">
                    <Link2 class="size-4 shrink-0" />
                    Same Person: Use This Record
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
            <Alert v-else-if="duplicateMatch" class="border-warning/40 bg-warning/10 *:[svg]:text-warning">
              <AlertTriangle />
              <AlertTitle>Possibly already registered</AlertTitle>
              <AlertDescription class="flex flex-col gap-2">
                <p>
                  {{ duplicateMatch.existingApplicant.surname }}, {{ duplicateMatch.existingApplicant.first_name }}
                  {{ duplicateMatch.existingApplicant.middle_name || '' }} · born
                  {{ formatDate(duplicateMatch.existingApplicant.date_of_birth) }}
                  <template v-if="duplicateMatch.existingPrograms.length"> · {{ duplicateMatch.existingPrograms.join(', ') }}</template>
                </p>
                <div class="flex flex-wrap gap-2">
                  <Button size="sm" class="cursor-pointer" :disabled="isSaving" @click="acceptAsExisting">
                    <Link2 class="size-4 shrink-0" />
                    Same Person: Use This Record
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    class="cursor-pointer"
                    @click="openRecord(duplicateMatch.existingApplicant.id)"
                  >
                    <ExternalLink class="size-4 shrink-0" />
                    Open
                  </Button>
                </div>
              </AlertDescription>
            </Alert>

            <!-- The office's fields -->
            <Card class="gap-4">
              <CardHeader>
                <CardTitle class="text-base">PESO Assessment</CardTitle>
              </CardHeader>
              <CardContent class="flex flex-col gap-4 text-xs">
                <div class="flex flex-col gap-2">
                  <span class="font-semibold text-foreground">Referred DOLE Programs & Assistance</span>
                  <div class="flex flex-wrap gap-2">
                    <label
                      v-for="prog in programOptions"
                      :key="prog"
                      class="flex cursor-pointer items-center gap-2 rounded-lg border p-2 transition-colors hover:bg-muted/40"
                      :class="referredPrograms.includes(prog) ? 'border-primary/40 bg-primary/15 font-bold text-primary' : ''"
                    >
                      <input
                        type="checkbox"
                        :checked="referredPrograms.includes(prog)"
                        class="size-3.5 cursor-pointer rounded accent-primary"
                        @change="toggleProgram(prog)"
                      />
                      <span>{{ prog }}</span>
                    </label>
                  </div>
                </div>

                <div class="flex flex-col gap-2">
                  <span class="font-semibold text-foreground">Documents Submitted</span>
                  <div class="flex flex-wrap gap-2">
                    <label
                      v-for="doc in documentOptions"
                      :key="doc"
                      class="flex items-center gap-2 rounded-lg border p-2 transition-colors"
                      :class="[
                        documentsSubmitted.includes(doc) ? 'border-primary/40 bg-primary/15 font-bold text-primary' : 'hover:bg-muted/40',
                        doc === 'NSRP' ? 'cursor-default' : 'cursor-pointer',
                      ]"
                    >
                      <input
                        type="checkbox"
                        :checked="documentsSubmitted.includes(doc)"
                        :disabled="doc === 'NSRP'"
                        class="size-3.5 rounded accent-primary"
                        @change="toggleDocument(doc)"
                      />
                      <span>{{ doc }}</span>
                    </label>
                  </div>
                </div>

                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <div class="grid gap-1.5">
                    <Label for="review-assessed-by" class="text-xs">Assessed By</Label>
                    <Input id="review-assessed-by" v-model="assessedByName" placeholder="PESO Officer Name" class="h-9 text-xs" />
                  </div>
                  <div class="grid gap-1.5">
                    <Label for="review-assessment-date" class="text-xs">Assessment Date</Label>
                    <Input id="review-assessment-date" v-model="assessmentDate" type="date" :max="todayMax" class="h-9 text-xs" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <div class="flex flex-col gap-2">
              <Button v-if="!isSamePerson" class="cursor-pointer" :disabled="isSaving || !!elsewhereTowns" @click="acceptAsNew">
                <Loader2 v-if="isSaving" class="size-4 shrink-0 animate-spin" />
                <UserPlus v-else-if="duplicateMatch" class="size-4 shrink-0" />
                <CheckCircle2 v-else class="size-4 shrink-0" />
                {{ duplicateMatch ? 'Different Person: Add as New Record' : 'Accept into Registry' }}
              </Button>
              <Button variant="outline" class="cursor-pointer text-destructive hover:text-destructive" :disabled="isSaving" @click="reject">
                <XCircle class="size-4 shrink-0" />
                Reject
              </Button>
            </div>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>
