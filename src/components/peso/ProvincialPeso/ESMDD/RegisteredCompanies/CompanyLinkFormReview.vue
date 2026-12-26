<script setup lang="ts">
import { AlertTriangle, ArrowLeft, CheckCircle2, ExternalLink, Link2, RotateCcw, XCircle } from '@lucide/vue'
import RegistrationSubmissionSummary from '@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationSubmissionSummary.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useCompanyLinkFormReview } from '@/composables/peso/useCompanyLinkFormReview'

const {
  form,
  sections,
  isLoading,
  loadError,
  isSaving,
  matches,
  canAcceptAsNew,
  accept,
  reject,
  reopen,
  openCompany,
  formsRoute,
  describeMatch,
  statusLabel,
  statusBadge,
  formatDateTime,
} = useCompanyLinkFormReview()
</script>

<template>
  <div class="flex flex-col gap-6 pb-16">
    <div>
      <Button variant="ghost" size="sm" class="-ml-2" as-child>
        <AppLink :to="formsRoute">
          <ArrowLeft class="size-4 shrink-0" />
          Submitted Forms
        </AppLink>
      </Button>
    </div>

    <div v-if="isLoading && !form" class="flex flex-col gap-4">
      <Skeleton class="h-9 w-72" />
      <Skeleton class="h-64 w-full rounded-xl" />
    </div>

    <Empty v-else-if="loadError || !form" class="border">
      <EmptyHeader>
        <EmptyTitle>Form not found</EmptyTitle>
        <EmptyDescription>{{ loadError }}</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div class="space-y-1">
          <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ form.business_name }}</h1>
          <p class="text-sm text-muted-foreground">{{ form.company_links?.label }} · Sent {{ formatDateTime(form.submitted_at) }}</p>
        </div>
        <Badge variant="outline" :class="['self-start', statusBadge[form.status]]">{{ statusLabel[form.status] }}</Badge>
      </div>

      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div class="lg:col-span-7 xl:col-span-8">
          <RegistrationSubmissionSummary :sections="sections" />
        </div>

        <div class="flex flex-col gap-4 lg:sticky lg:top-20 lg:col-span-5 xl:col-span-4">
          <!-- Reviewed already -->
          <Card v-if="form.status !== 'pending'" class="gap-3">
            <CardContent class="flex flex-col gap-3 text-sm">
              <p>{{ statusLabel[form.status] }} {{ formatDateTime(form.reviewed_at) }}.</p>
              <Button v-if="form.status === 'accepted' && form.establishment_id" @click="openCompany(form.establishment_id)">
                <ExternalLink class="size-4 shrink-0" />
                Open Company
              </Button>
              <Button v-if="form.status === 'rejected'" variant="outline" :disabled="isSaving" @click="reopen">
                <RotateCcw class="size-4 shrink-0" />
                Back to Review
              </Button>
            </CardContent>
          </Card>

          <template v-else>
            <Alert v-if="matches.length" class="border-warning/40 bg-warning/10 *:[svg]:text-warning">
              <AlertTriangle />
              <AlertTitle>{{ canAcceptAsNew ? 'Same TIN in another town' : 'Already registered' }}</AlertTitle>
              <AlertDescription class="flex w-full flex-col gap-3">
                <div v-for="match in matches" :key="match.id" class="flex flex-col items-start gap-2">
                  <div>
                    <div class="font-medium text-foreground">{{ match.business_name }}</div>
                    <div class="text-xs">{{ describeMatch(match) }}</div>
                  </div>
                  <Button size="sm" :disabled="isSaving" @click="accept(match)">
                    <Link2 class="size-4 shrink-0" />
                    Same Company: Use This Record
                  </Button>
                </div>
              </AlertDescription>
            </Alert>

            <Card>
              <CardContent class="flex flex-col gap-2">
                <Button v-if="canAcceptAsNew" :disabled="isSaving" @click="accept()">
                  <CheckCircle2 class="size-4 shrink-0" />
                  Accept as New Company
                </Button>
                <Button variant="outline" class="text-destructive hover:text-destructive" :disabled="isSaving" @click="reject">
                  <XCircle class="size-4 shrink-0" />
                  Reject
                </Button>
              </CardContent>
            </Card>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>
