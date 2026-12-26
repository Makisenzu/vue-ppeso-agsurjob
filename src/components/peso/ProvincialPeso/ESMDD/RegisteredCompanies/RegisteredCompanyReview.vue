<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { ArrowLeft, ExternalLink, FileText, Loader2, Printer } from '@lucide/vue'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import SearchSelect from '@/components/SearchSelect.vue'
import { useRegisteredCompanyReview } from '@/composables/peso/provincialPeso/useRegisteredCompanyReview'

/** Review page of a registered company: its profile, its submitted documents and their statuses */
const {
  company,
  listRoute,
  form2Route,
  load,
  isLoading,
  isSaving,
  errorMessage,
  companyName,
  companyInitials,
  logoUrl,
  registeredDate,
  profileSections,
  companyStatusBadge,
  items,
  summary,
  openDocument,
  companyDraft,
  documentDrafts,
  hasChanges,
  setCompanyStatus,
  setDocumentStatus,
  saveReview,
  companyStatusOptions,
  documentStatusOptions,
  formatFileSize,
  formatSubmittedDate,
} = useRegisteredCompanyReview()

// The map library loads only for a company that pinned its office
const CompanyMap = defineAsyncComponent(
  () => import('@/components/employer/CompanyManagement/CompanyProfile/CompanyMap.vue'),
)
</script>

<template>
  <div class="w-full min-w-0 space-y-4">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="listRoute">
        <ArrowLeft class="size-4" />
        Back to Registered Companies
      </AppLink>
    </Button>

    <!-- Error -->
    <div
      v-if="errorMessage"
      class="space-y-3 rounded border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive"
    >
      <p>{{ errorMessage }}</p>
      <Button variant="outline" size="sm" @click="load">Try again</Button>
    </div>

    <!-- Loading -->
    <div v-else-if="isLoading || !company" class="space-y-4">
      <Skeleton class="h-20 w-full rounded-xl" />
      <div class="grid gap-4 lg:grid-cols-12">
        <Skeleton class="h-96 w-full rounded-xl lg:col-span-7" />
        <Skeleton class="h-96 w-full rounded-xl lg:col-span-5" />
      </div>
    </div>

    <template v-else>
      <!-- Header -->
      <div class="flex flex-wrap items-center gap-4">
        <Avatar class="size-14 shrink-0 border bg-background sm:size-16">
          <AvatarImage v-if="logoUrl" :src="logoUrl" :alt="`Logo of ${companyName}`" class="object-contain p-1" />
          <AvatarFallback class="bg-primary/10 text-lg font-semibold text-primary">{{ companyInitials }}</AvatarFallback>
        </Avatar>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 class="min-w-0 break-words text-2xl font-bold tracking-tight sm:text-3xl">{{ companyName }}</h1>
            <Badge variant="outline" :class="companyStatusBadge.class">{{ companyStatusBadge.label }}</Badge>
          </div>
          <p class="text-sm text-muted-foreground">Registered {{ registeredDate }}</p>
        </div>
        <Button v-if="form2Route" class="w-full sm:w-auto" as-child>
          <AppLink :to="form2Route">
            <Printer class="size-4" />
            NSRP Form 2
          </AppLink>
        </Button>
      </div>

      <div class="grid items-start gap-4 lg:grid-cols-12">
        <!-- Company profile -->
        <div class="min-w-0 space-y-4 lg:col-span-7">
          <Card v-for="section in profileSections" :key="section.title">
            <CardHeader>
              <CardTitle class="text-base">{{ section.title }}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <div v-for="row in section.rows" :key="row.label" class="min-w-0">
                  <dt class="text-xs text-muted-foreground">{{ row.label }}</dt>
                  <dd class="break-words text-sm font-medium text-foreground">{{ row.value || '—' }}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card v-if="company.company_description?.trim()">
            <CardHeader>
              <CardTitle class="text-base">About the Company</CardTitle>
            </CardHeader>
            <CardContent>
              <p class="whitespace-pre-wrap text-sm leading-relaxed">{{ company.company_description }}</p>
            </CardContent>
          </Card>

          <Card v-if="company.latitude !== null && company.longitude !== null">
            <CardHeader>
              <CardTitle class="text-base">Location</CardTitle>
            </CardHeader>
            <CardContent>
              <CompanyMap :latitude="company.latitude" :longitude="company.longitude" :company-name="companyName" />
            </CardContent>
          </Card>
        </div>

        <!-- Documents and status -->
        <form class="min-w-0 space-y-4 lg:sticky lg:top-20 lg:col-span-5" @submit.prevent="saveReview">
          <Card>
            <CardHeader>
              <CardTitle class="text-base">Submitted Documents</CardTitle>
              <CardAction v-if="summary.total" class="text-xs text-muted-foreground">
                {{ summary.approved }} of {{ summary.total }} approved
              </CardAction>
            </CardHeader>
            <CardContent>
              <p v-if="items.length === 0" class="text-sm text-muted-foreground">
                No requirements set up yet.
              </p>

              <ul v-else class="divide-y">
                <li v-for="item in items" :key="item.templateId" class="space-y-3 py-4 first:pt-0 last:pb-0">
                  <div class="flex items-start justify-between gap-4">
                    <div class="min-w-0 space-y-1">
                      <p class="text-sm font-medium text-foreground">{{ item.name }}</p>
                      <template v-if="item.files.length">
                        <button
                          v-for="file in item.files"
                          :key="file.id"
                          type="button"
                          class="group flex max-w-full cursor-pointer items-center gap-1.5 text-left text-sm text-primary"
                          :title="`Open ${file.filename}`"
                          @click="openDocument(file.path)"
                        >
                          <FileText class="size-4 shrink-0" />
                          <span class="min-w-0 truncate group-hover:underline">{{ file.filename }}</span>
                          <ExternalLink class="size-3.5 shrink-0" />
                          <span class="shrink-0 text-xs text-muted-foreground max-sm:hidden">{{ formatFileSize(file.size) }}</span>
                        </button>
                        <p v-if="item.submission?.submitted_at" class="text-xs text-muted-foreground">
                          Submitted {{ formatSubmittedDate(item.submission.submitted_at) }}
                        </p>
                      </template>
                      <p v-else class="text-xs text-muted-foreground">Not submitted</p>
                    </div>

                    <SearchSelect
                      v-if="item.submission && documentDrafts[item.submission.id]"
                      :model-value="documentDrafts[item.submission.id].status"
                      :options="documentStatusOptions"
                      :disabled="isSaving"
                      placeholder="Status"
                      class="w-32 shrink-0"
                      @update:model-value="(value) => item.submission && setDocumentStatus(item.submission.id, value)"
                    />
                  </div>

                  <template v-if="item.submission && documentDrafts[item.submission.id]?.status === 'rejected'">
                    <Textarea
                      v-model="documentDrafts[item.submission.id].remarks"
                      rows="2"
                      placeholder="Reason for rejecting"
                      :disabled="isSaving"
                      :aria-invalid="!!documentDrafts[item.submission.id].error"
                    />
                    <p v-if="documentDrafts[item.submission.id].error" class="text-xs text-destructive">
                      {{ documentDrafts[item.submission.id].error }}
                    </p>
                  </template>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle id="company-status-title" class="text-base">Company Status</CardTitle>
            </CardHeader>
            <CardContent class="space-y-2">
              <SearchSelect
                id="company-status"
                aria-labelledby="company-status-title"
                :model-value="companyDraft.status"
                :options="companyStatusOptions"
                :disabled="isSaving"
                placeholder="Status"
                class="w-full"
                @update:model-value="setCompanyStatus"
              />
              <p class="text-xs text-muted-foreground">Verified when all documents are approved, Pending if one is rejected.</p>
              <template v-if="companyDraft.status === 'rejected'">
                <Textarea
                  v-model="companyDraft.remarks"
                  rows="3"
                  placeholder="Reason for rejecting"
                  :disabled="isSaving"
                  :aria-invalid="!!companyDraft.error"
                />
                <p v-if="companyDraft.error" class="text-xs text-destructive">{{ companyDraft.error }}</p>
              </template>
            </CardContent>
          </Card>

          <div class="flex justify-end">
            <Button type="submit" class="w-full sm:w-auto" :disabled="!hasChanges || isSaving">
              <Loader2 v-if="isSaving" class="size-4 animate-spin" />
              {{ isSaving ? 'Saving...' : 'Save Changes' }}
            </Button>
          </div>
        </form>
      </div>
    </template>
  </div>
</template>
