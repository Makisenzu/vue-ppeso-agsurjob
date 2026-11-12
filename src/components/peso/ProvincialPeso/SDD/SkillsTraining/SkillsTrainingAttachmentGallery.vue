<script setup lang="ts">
import { ChevronLeft, ChevronRight, ExternalLink, FileText } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSkillsTrainingAttachmentGallery } from '@/composables/peso/provincialPeso/useSkillsTrainingAttachments'

/** The training's pictures and files on its page (read-only; managed in the Edit sheet) */
const props = defineProps<{
  trainingId: string
  /** The Edit sheet is open: the list reloads when it closes */
  editing: boolean
}>()

const { attachments, images, files, isLoading, attachmentError, preview, previewLabel, isPreviewOpen, openPreview, showPrevious, showNext } =
  useSkillsTrainingAttachmentGallery(
    () => props.trainingId,
    () => props.editing,
  )
</script>

<template>
  <div class="grid gap-2">
    <h2 class="text-xs text-muted-foreground">Attachments</h2>

    <div v-if="isLoading && attachments.length === 0" class="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" aria-busy="true">
      <Skeleton v-for="i in 3" :key="i" class="aspect-square w-full rounded-lg" />
    </div>

    <p v-else-if="attachmentError" class="text-sm text-destructive">{{ attachmentError }}</p>

    <p v-else-if="attachments.length === 0" class="text-sm text-muted-foreground">No attachments. Edit the training to add them.</p>

    <template v-else>
      <!-- Pictures -->
      <ul v-if="images.length" class="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        <li v-for="(image, index) in images" :key="image.id">
          <button
            type="button"
            class="group block aspect-square w-full cursor-pointer overflow-hidden rounded-lg border bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            :aria-label="`View ${image.filename}`"
            @click="openPreview(index)"
          >
            <img :src="image.url" :alt="image.filename" class="size-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
          </button>
        </li>
      </ul>

      <!-- PDFs (and pictures whose link couldn't be made) -->
      <ul v-if="files.length" class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="file in files" :key="file.id">
          <component
            :is="file.url ? 'AppLink' : 'div'"
            v-bind="file.url ? { href: file.url, target: '_blank' } : {}"
            class="flex min-w-0 items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-muted/50"
          >
            <FileText class="size-5 shrink-0 text-muted-foreground" />
            <span class="grid min-w-0 flex-1 gap-0.5">
              <span class="truncate text-sm font-medium">{{ file.filename }}</span>
              <span class="text-xs text-muted-foreground">{{ file.sizeLabel || 'File' }}</span>
            </span>
            <ExternalLink v-if="file.url" class="size-4 shrink-0 text-muted-foreground" />
          </component>
        </li>
      </ul>
    </template>

    <!-- Picture preview -->
    <Dialog v-model:open="isPreviewOpen">
      <DialogContent class="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle class="truncate pr-6">{{ preview?.filename }}</DialogTitle>
          <DialogDescription>{{ previewLabel }}</DialogDescription>
        </DialogHeader>
        <div v-if="preview" class="flex items-center justify-center overflow-hidden rounded-lg bg-muted">
          <img :src="preview.url" :alt="preview.filename" class="max-h-[70vh] w-auto object-contain" />
        </div>
        <div class="flex items-center justify-between gap-2">
          <div class="flex gap-2">
            <Button v-if="images.length > 1" variant="outline" size="icon" class="cursor-pointer" aria-label="Previous picture" @click="showPrevious">
              <ChevronLeft class="size-4 shrink-0" />
            </Button>
            <Button v-if="images.length > 1" variant="outline" size="icon" class="cursor-pointer" aria-label="Next picture" @click="showNext">
              <ChevronRight class="size-4 shrink-0" />
            </Button>
          </div>
          <Button v-if="preview" variant="outline" size="sm" class="cursor-pointer" as-child>
            <AppLink :href="preview.url" target="_blank">
              <ExternalLink class="size-4 shrink-0" />
              Open full size
            </AppLink>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>
