<script setup lang="ts">
import { computed, ref } from 'vue'
import { Ellipsis, ExternalLink, FileText, Loader2, Paperclip, Plus, RefreshCw, Trash2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useJobFairAttachments, type SavedAttachment } from '@/composables/peso/provincialPeso/useJobFairAttachments'

const props = defineProps<{
  jobFairId: string
  disabled?: boolean
  /** Job fair page: a row of thumbnails with a ⋯ menu each, instead of file rows and a drop zone */
  gallery?: boolean
  /** View only (Provincial PESO on a town's job fair): no add, replace or delete */
  readonly?: boolean
}>()

const {
  attachments,
  isLoading,
  isUploading,
  busyIds,
  attachmentError,
  attachmentToDelete,
  remainingSlots,
  attachmentAccept,
  attachmentMaxSizeMB,
  attachmentMaxFiles,
  addAttachments,
  replaceAttachment,
  requestDeleteAttachment,
  cancelDeleteAttachment,
  confirmDeleteAttachment,
} = useJobFairAttachments(() => props.jobFairId)

const isDraggingFiles = ref(false)
const canAdd = computed(() => !props.disabled && !isUploading.value && remainingSlots.value > 0)

const isDeleteDialogOpen = computed({
  get: () => attachmentToDelete.value !== null,
  set: (open) => {
    if (!open) cancelDeleteAttachment()
  },
})
const isDeletingTarget = computed(() => !!attachmentToDelete.value && busyIds.value.has(attachmentToDelete.value.id))

// One hidden input serves every "Replace" button; we remember which row asked.
const replaceInput = ref<HTMLInputElement | null>(null)
const replaceTarget = ref<SavedAttachment | null>(null)

function pickReplacement(attachment: SavedAttachment) {
  replaceTarget.value = attachment
  replaceInput.value?.click()
}

function onReplaceInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  if (replaceTarget.value) replaceAttachment(replaceTarget.value, input.files?.[0])
  replaceTarget.value = null
  input.value = ''
}

function onAddInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  addAttachments(input.files)
  // Clear the input so picking the same file again still fires `change`
  input.value = ''
}

function onDrop(event: DragEvent) {
  isDraggingFiles.value = false
  if (!canAdd.value) return
  addAttachments(event.dataTransfer?.files ?? null)
}
</script>

<template>
  <div class="grid gap-2">
    <div class="flex items-baseline justify-between gap-2">
      <p class="text-sm font-medium">Attachments</p>
      <span v-if="!readonly" class="text-xs text-muted-foreground">{{ attachments.length }} / {{ attachmentMaxFiles }}</span>
    </div>

    <!-- Gallery: thumbnails, then an add tile -->
    <div v-if="gallery" class="flex flex-wrap gap-3">
      <template v-if="isLoading">
        <Skeleton v-for="i in 2" :key="i" class="aspect-[4/3] w-32 rounded-md" />
      </template>
      <template v-else>
        <div v-for="attachment in attachments" :key="attachment.id" class="relative w-32 min-w-0">
          <AppLink
            :href="attachment.url"
            target="_blank"
            :aria-label="`Open ${attachment.filename}`"
            class="block aspect-[4/3] overflow-hidden rounded-md border bg-muted transition-opacity hover:opacity-90"
          >
            <img v-if="attachment.isImage" :src="attachment.url" :alt="attachment.filename" class="size-full object-cover">
            <span v-else class="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground">
              <FileText class="size-6" />
              <span class="text-[10px] font-medium uppercase">PDF</span>
            </span>
          </AppLink>
          <div
            v-if="busyIds.has(attachment.id)"
            class="absolute inset-x-0 top-0 flex aspect-[4/3] items-center justify-center rounded-md bg-background/70"
          >
            <Loader2 class="size-5 animate-spin text-muted-foreground" />
          </div>
          <DropdownMenu v-if="!readonly">
            <DropdownMenuTrigger as-child>
              <Button
                variant="secondary"
                size="icon"
                class="absolute top-1.5 right-1.5 size-6 cursor-pointer bg-background/85 backdrop-blur-sm hover:bg-background"
                :aria-label="`Options for ${attachment.filename}`"
                :disabled="disabled || busyIds.has(attachment.id)"
              >
                <Ellipsis class="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem @select="pickReplacement(attachment)">
                <RefreshCw class="size-4" />
                Replace
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" @select="requestDeleteAttachment(attachment)">
                <Trash2 class="size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <p class="mt-1.5 truncate text-xs text-muted-foreground" :title="attachment.filename">{{ attachment.filename }}</p>
        </div>

        <label
          v-if="!readonly && remainingSlots > 0"
          class="flex aspect-[4/3] w-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground has-disabled:cursor-not-allowed has-disabled:opacity-50"
          :class="{ 'border-primary bg-primary/5 text-foreground': isDraggingFiles }"
          @dragover.prevent="isDraggingFiles = true"
          @dragleave.prevent="isDraggingFiles = false"
          @drop.prevent="onDrop"
        >
          <Loader2 v-if="isUploading" class="size-5 animate-spin" />
          <Plus v-else class="size-5" />
          <span class="text-xs font-medium">{{ isUploading ? 'Uploading...' : 'Add' }}</span>
          <input
            type="file"
            class="sr-only"
            multiple
            :accept="attachmentAccept"
            :disabled="!canAdd"
            @change="onAddInputChange"
          >
        </label>
      </template>
    </div>

    <!-- Saved attachments -->
    <div v-else-if="isLoading" class="grid gap-2 sm:grid-cols-2">
      <Skeleton v-for="i in 2" :key="i" class="h-14 w-full rounded-xl" />
    </div>

    <div v-else-if="attachments.length" class="grid gap-2 sm:grid-cols-2">
      <Attachment
        v-for="attachment in attachments"
        :key="attachment.id"
        :state="busyIds.has(attachment.id) ? 'processing' : 'done'"
        class="w-full min-w-0"
      >
        <AttachmentMedia :variant="attachment.isImage ? 'image' : 'icon'">
          <img v-if="attachment.isImage" :src="attachment.url" :alt="attachment.filename">
          <FileText v-else />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle class="block truncate">{{ attachment.filename }}</AttachmentTitle>
          <AttachmentDescription>{{ attachment.sizeLabel }}</AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction as-child :aria-label="`Open ${attachment.filename}`">
            <AppLink :href="attachment.url" target="_blank">
              <ExternalLink />
            </AppLink>
          </AttachmentAction>
          <AttachmentAction
            v-if="!readonly"
            type="button"
            :aria-label="`Replace ${attachment.filename}`"
            :disabled="disabled || busyIds.has(attachment.id)"
            @click="pickReplacement(attachment)"
          >
            <Loader2 v-if="busyIds.has(attachment.id)" class="animate-spin" />
            <RefreshCw v-else />
          </AttachmentAction>
          <AttachmentAction
            v-if="!readonly"
            type="button"
            class="hover:text-destructive"
            :aria-label="`Delete ${attachment.filename}`"
            :disabled="disabled || busyIds.has(attachment.id)"
            @click="requestDeleteAttachment(attachment)"
          >
            <Trash2 />
          </AttachmentAction>
        </AttachmentActions>
      </Attachment>
    </div>

    <p v-else class="text-sm text-muted-foreground">No attachments yet.</p>

    <!-- Add more -->
    <label
      v-if="!readonly && !gallery && remainingSlots > 0"
      class="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-5 text-center transition-colors hover:bg-muted/50 has-disabled:cursor-not-allowed has-disabled:opacity-50"
      :class="{ 'border-primary bg-primary/5': isDraggingFiles }"
      @dragover.prevent="isDraggingFiles = true"
      @dragleave.prevent="isDraggingFiles = false"
      @drop.prevent="onDrop"
    >
      <Loader2 v-if="isUploading" class="size-5 animate-spin text-muted-foreground" />
      <Paperclip v-else class="size-5 text-muted-foreground" />
      <span class="text-sm font-medium">{{ isUploading ? 'Uploading...' : 'Add attachments' }}</span>
      <span class="text-xs text-muted-foreground">
        Images or PDF · up to {{ attachmentMaxSizeMB }}MB each · saved immediately
      </span>
      <input
        type="file"
        class="sr-only"
        multiple
        :accept="attachmentAccept"
        :disabled="!canAdd"
        @change="onAddInputChange"
      >
    </label>

    <input
      ref="replaceInput"
      type="file"
      class="hidden"
      :accept="attachmentAccept"
      @change="onReplaceInputChange"
    >

    <p v-if="readonly && !isLoading && attachments.length === 0 && gallery" class="text-sm text-muted-foreground">No attachments.</p>
    <p v-if="!readonly" class="text-xs text-muted-foreground">
      Images appear on the job fair post. The first is the cover.<template v-if="gallery"> Images or PDF, up to {{ attachmentMaxSizeMB }}MB each.</template>
    </p>
    <p v-if="attachmentError" class="text-sm text-destructive">{{ attachmentError }}</p>

    <!-- Delete Confirmation -->
    <AlertDialog v-model:open="isDeleteDialogOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete attachment?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong class="font-medium text-foreground">{{ attachmentToDelete?.filename }}</strong> will be
            permanently deleted. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeletingTarget">Cancel</AlertDialogCancel>
          <Button variant="destructive" class="cursor-pointer" :disabled="isDeletingTarget" @click="confirmDeleteAttachment">
            <Loader2 v-if="isDeletingTarget" class="size-4 shrink-0 animate-spin" />
            {{ isDeletingTarget ? 'Deleting...' : 'Delete' }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
