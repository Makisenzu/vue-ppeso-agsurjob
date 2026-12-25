<script setup lang="ts">
import { ArrowLeft, Download, Eye, FileText, Loader2, SquarePen, UserX } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import AccountStatusCard from '@/components/admin/AccountStatusCard.vue'
import AdminDetailsCard from '@/components/admin/AdminDetailsCard.vue'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useDirectoryDetails } from '@/composables/admin/useDirectoryDetails'
import { formatDate, formatFileSize, getStatusBadgeClass } from '@/helpers/admin/systemDirectoryHelper'
import { getRequirementAttachmentState } from '@/helpers/applicant/applicantRequirementDocuments'

const {
  record,
  isLoading,
  isSubmitting,
  name,
  initials,
  cards,
  saveStatus,
  documentStatusOptions,
  selectedDocument,
  isDocumentSheetOpen,
  setDocumentSheetOpen,
  documentStatus,
  remarks,
  remarksError,
  isRemarksRequired,
  saveDocumentStatus,
  editDocument,
  viewFile,
  downloadFile,
} = useDirectoryDetails()
</script>

<template>
  <div class="w-full min-w-0 space-y-6 pb-12">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="{ name: 'directory' }">
        <ArrowLeft class="size-4" />
        Back to Directory
      </AppLink>
    </Button>

    <div v-if="isLoading && !record" class="space-y-6">
      <Skeleton class="h-32 w-full rounded-xl" />
      <Skeleton class="h-80 w-full rounded-xl" />
    </div>

    <Empty v-else-if="!record" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon"><UserX /></EmptyMedia>
        <EmptyTitle>Record not found</EmptyTitle>
        <EmptyDescription>It may have been deleted.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <Card>
        <CardContent class="flex items-center gap-4">
          <Avatar class="size-20 shrink-0 rounded-xl border">
            <AvatarImage v-if="record.avatarUrl" :src="record.avatarUrl" alt="" class="object-cover" />
            <AvatarFallback class="rounded-xl text-lg">{{ initials }}</AvatarFallback>
          </Avatar>
          <div class="min-w-0 space-y-1">
            <h1 class="text-2xl font-bold tracking-tight break-words sm:text-3xl">{{ name }}</h1>
            <p v-if="record.email" class="text-sm break-all text-muted-foreground">{{ record.email }}</p>
          </div>
        </CardContent>
      </Card>

      <AccountStatusCard :status="record.status" :is-saving="isSubmitting" :save="saveStatus" />

      <Card>
        <CardHeader><CardTitle>Submitted Files</CardTitle></CardHeader>
        <CardContent class="space-y-2">
          <p v-if="!record.documents?.length" class="text-sm text-muted-foreground">No files submitted yet.</p>
          <Attachment v-for="doc in record.documents" :key="doc.id" class="w-full" :state="getRequirementAttachmentState(doc.status)">
            <AttachmentMedia>
              <FileText class="size-4 text-muted-foreground" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{{ doc.name }}</AttachmentTitle>
              <AttachmentDescription>
                <span>{{ doc.filename || 'Submitted' }}<template v-if="doc.size"> · {{ formatFileSize(doc.size) }}</template></span>
                <span v-if="doc.created_at" class="hidden sm:inline"> · {{ formatDate(doc.created_at) }}</span>
              </AttachmentDescription>
            </AttachmentContent>
            <AttachmentActions>
              <Badge variant="outline" :class="['mr-1 capitalize', getStatusBadgeClass(doc.status)]">{{ doc.status || 'submitted' }}</Badge>
              <AttachmentAction title="Edit status" aria-label="Edit status" @click="editDocument(doc)">
                <SquarePen class="size-4" />
              </AttachmentAction>
              <template v-if="doc.path || doc.publicUrl">
                <AttachmentAction title="View" aria-label="View" @click="viewFile(doc)">
                  <Eye class="size-4" />
                </AttachmentAction>
                <AttachmentAction title="Download" aria-label="Download" @click="downloadFile(doc)">
                  <Download class="size-4" />
                </AttachmentAction>
              </template>
            </AttachmentActions>
          </Attachment>
        </CardContent>
      </Card>

      <div class="grid gap-6 lg:grid-cols-2">
        <AdminDetailsCard v-for="card in cards" :key="card.title" :title="card.title" :rows="card.rows" />
      </div>
    </template>

    <Sheet :open="isDocumentSheetOpen" @update:open="setDocumentSheetOpen">
      <SheetContent class="flex h-full flex-col p-0 sm:max-w-md">
        <form v-if="selectedDocument" class="contents" @submit.prevent="saveDocumentStatus">
          <SheetHeader class="shrink-0 px-6 pt-6 pb-2">
            <SheetTitle>Document Status</SheetTitle>
            <SheetDescription>{{ selectedDocument.name || selectedDocument.filename }}</SheetDescription>
          </SheetHeader>
          <div class="flex-1 space-y-4 overflow-y-auto px-6 py-4">
            <div class="space-y-2">
              <Label for="document-status">Status</Label>
              <SearchSelect id="document-status" v-model="documentStatus" :options="documentStatusOptions" class="w-full" />
            </div>
            <div v-if="isRemarksRequired" class="space-y-2">
              <Label for="document-remarks">Remarks <span class="text-destructive">*</span></Label>
              <Textarea
                id="document-remarks"
                v-model="remarks"
                rows="4"
                placeholder="What is wrong with the document, so the user can re-upload it"
                :aria-invalid="!!remarksError"
              />
              <p v-if="remarksError" class="text-sm text-destructive">{{ remarksError }}</p>
            </div>
          </div>
          <SheetFooter class="shrink-0 flex-row justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" class="cursor-pointer" :disabled="isSubmitting" @click="setDocumentSheetOpen(false)">Cancel</Button>
            <Button type="submit" class="cursor-pointer" :disabled="isSubmitting">
              <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
              Save
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  </div>
</template>
