<script setup lang="ts">
import { ref } from 'vue'
import { FileText, Paperclip, X } from '@lucide/vue'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment'
import type { PendingTrainingAttachment } from '@/composables/peso/provincialPeso/useSkillsTrainingForm'
import SkillsTrainingAttachmentManager from './SkillsTrainingAttachmentManager.vue'

/**
 * The Attachments field of the Add / Edit Training sheet, like job fairs: when adding, files are picked here and
 * uploaded once the training is saved; when editing (trainingId set), changes save right away.
 */
const props = defineProps<{
  /** null while adding a training */
  trainingId: string | null
  pending: PendingTrainingAttachment[]
  error: string | null
  canAdd: boolean
  accept: string
  maxSizeMB: number
  maxFiles: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'add', files: FileList | File[] | null): void
  (e: 'remove', id: string): void
}>()

const isDraggingFiles = ref(false)

function onInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  emit('add', input.files)
  // Clear the input so picking the same file again still fires `change`
  input.value = ''
}

function onDrop(event: DragEvent) {
  isDraggingFiles.value = false
  if (props.disabled || !props.canAdd) return
  emit('add', event.dataTransfer?.files ?? null)
}
</script>

<template>
  <!-- Editing: saved attachments, changes save right away -->
  <SkillsTrainingAttachmentManager v-if="trainingId" :training-id="trainingId" :disabled="disabled" />

  <!-- Adding: picked now, uploaded after the training is saved -->
  <div v-else class="grid gap-2">
    <p class="text-sm font-medium">Attachments <span class="font-normal text-muted-foreground">(optional)</span></p>

    <label
      class="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center transition-colors hover:bg-muted/50 has-disabled:cursor-not-allowed has-disabled:opacity-50"
      :class="{ 'border-primary bg-primary/5': isDraggingFiles }"
      @dragover.prevent="isDraggingFiles = true"
      @dragleave.prevent="isDraggingFiles = false"
      @drop.prevent="onDrop"
    >
      <Paperclip class="size-5 text-muted-foreground" />
      <span class="text-sm font-medium">Click to upload or drag files here</span>
      <span class="text-xs text-muted-foreground">Images or PDF · up to {{ maxSizeMB }}MB each · max {{ maxFiles }} files</span>
      <input type="file" class="sr-only" multiple :accept="accept" :disabled="disabled || !canAdd" @change="onInputChange" />
    </label>

    <p class="text-xs text-muted-foreground">Photos, the attendance sheet, certificates or the agency's report.</p>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

    <div v-if="pending.length" class="grid gap-2 sm:grid-cols-2">
      <Attachment v-for="attachment in pending" :key="attachment.id" :state="disabled ? 'uploading' : 'idle'" class="w-full min-w-0">
        <AttachmentMedia :variant="attachment.isImage ? 'image' : 'icon'">
          <img v-if="attachment.previewUrl" :src="attachment.previewUrl" :alt="attachment.file.name" />
          <FileText v-else />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle class="block truncate">{{ attachment.file.name }}</AttachmentTitle>
          <AttachmentDescription>{{ attachment.sizeLabel }}</AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction
            type="button"
            :aria-label="`Remove ${attachment.file.name}`"
            :disabled="disabled"
            @click="emit('remove', attachment.id)"
          >
            <X />
          </AttachmentAction>
        </AttachmentActions>
      </Attachment>
    </div>
  </div>
</template>
