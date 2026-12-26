<script setup lang="ts">
import { AlertTriangle, ArrowLeft, Building2, ExternalLink, Loader2, Plus } from '@lucide/vue'
import NsrpForm2Fields from '@/components/NsrpForm2Fields.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useCompanyForm } from '@/composables/peso/provincialPeso/useCompanyForm'

// Add / Edit Company page (NSRP Form 2), for the PESO offices and admin. Rendering only.
const {
  listRoute,
  isEditMode,
  isLoading,
  loadError,
  isSubmitting,
  companyName,
  submit,
  cancel,
  matches,
  canAddAnyway,
  addAnyway,
  addToList,
  openMatch,
  describeMatch,
} = useCompanyForm()
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="listRoute">
        <ArrowLeft class="size-4" />
        Back to Registered Companies
      </AppLink>
    </Button>

    <div v-if="isLoading" class="space-y-4">
      <Skeleton class="h-9 w-64" />
      <Skeleton class="h-96 w-full" />
    </div>

    <Empty v-else-if="loadError" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Building2 /></EmptyMedia>
        <EmptyTitle>Company not found</EmptyTitle>
        <EmptyDescription>{{ loadError }}</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <h1 class="text-2xl font-bold tracking-tight wrap-break-word sm:text-3xl">{{ isEditMode ? companyName : 'Add Company' }}</h1>

      <!-- Already registered -->
      <Alert v-if="matches.length" class="border-warning/40 bg-warning/10 *:[svg]:text-warning">
        <AlertTriangle />
        <AlertTitle>Already registered</AlertTitle>
        <AlertDescription class="flex w-full flex-col gap-3">
          <ul class="w-full divide-y rounded-md border bg-background text-foreground">
            <li
              v-for="match in matches"
              :key="match.id"
              class="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div class="min-w-0">
                <div class="font-medium">{{ match.business_name }}</div>
                <div class="text-xs text-muted-foreground">{{ describeMatch(match) }}</div>
              </div>
              <Button v-if="match.is_mine" type="button" size="sm" variant="outline" @click="openMatch(match)">
                <ExternalLink class="size-4" />
                Open
              </Button>
              <Button v-else type="button" size="sm" :disabled="isSubmitting" @click="addToList(match)">
                <Plus class="size-4" />
                Add to My Companies
              </Button>
            </li>
          </ul>
          <div v-if="canAddAnyway" class="flex flex-wrap items-center gap-2">
            <p>Same TIN in another town. Is this a separate branch?</p>
            <Button type="button" size="sm" variant="outline" :disabled="isSubmitting" @click="addAnyway">Add as New Company</Button>
          </div>
        </AlertDescription>
      </Alert>

      <form class="space-y-6" @submit.prevent="submit">
        <NsrpForm2Fields :disabled="isSubmitting" />
        <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" :disabled="isSubmitting" @click="cancel">Cancel</Button>
          <Button type="submit" :disabled="isSubmitting">
            <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
            {{ isSubmitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Add Company' }}
          </Button>
        </div>
      </form>
    </template>
  </div>
</template>
