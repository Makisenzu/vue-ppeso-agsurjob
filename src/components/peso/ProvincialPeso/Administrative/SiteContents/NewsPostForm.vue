<script setup lang="ts">
import { ArrowLeft, ImagePlus, Loader2, Newspaper, Trash2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import DatePickerField from '@/components/DatePickerField.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { useNewsPostForm } from '@/composables/peso/provincialPeso/useNewsPostForm'

// Add / Edit News Post page (DESIGN.md 5.1: a form page, not a modal). Rendering only.
const {
  backTo,
  isEditMode,
  isLoading,
  isNotFound,
  isSaving,
  coverUrl,
  photos,
  fileErrors,
  selectCover,
  removeCover,
  selectPhotos,
  removePhoto,
  cancel,
  submitPost,
  statusOptions,
  limits,
  imageAccept,
  imageMaxMb,
  canAddPhotos,
} = useNewsPostForm()
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl space-y-6">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        Back to News &amp; Updates
      </AppLink>
    </Button>

    <header class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ isEditMode ? 'Edit Post' : 'New Post' }}</h1>
      <p class="text-sm text-muted-foreground">Shown on the What is PESO? page and the News pages once published.</p>
    </header>

    <div v-if="isLoading" class="space-y-4">
      <Skeleton v-for="i in 5" :key="i" class="h-10 w-full" />
    </div>

    <Empty v-else-if="isNotFound" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Newspaper />
        </EmptyMedia>
        <EmptyTitle>Post not found</EmptyTitle>
        <EmptyDescription>It may have been deleted.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <form v-else class="space-y-6" @submit="submitPost">
      <!-- Article -->
      <section class="grid gap-4">
        <h2 class="text-base font-semibold">Article</h2>

        <FormField v-slot="{ componentField }" name="title">
          <FormItem>
            <FormLabel>Title</FormLabel>
            <FormControl>
              <Input
                v-bind="componentField"
                :maxlength="limits.title"
                placeholder="e.g. PESO holds Job Fair in Bayugan City"
                :disabled="isSaving"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="summary">
          <FormItem>
            <FormLabel>Summary <span class="font-normal text-muted-foreground">(optional)</span></FormLabel>
            <FormControl>
              <Textarea
                v-bind="componentField"
                rows="2"
                :maxlength="limits.summary"
                placeholder="One or two sentences shown on the news cards"
                :disabled="isSaving"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="body">
          <FormItem>
            <FormLabel>Body</FormLabel>
            <FormControl>
              <Textarea
                v-bind="componentField"
                rows="12"
                :maxlength="limits.body"
                placeholder="Write the article. Leave a blank line between paragraphs."
                :disabled="isSaving"
              />
            </FormControl>
            <FormDescription>Leave a blank line between paragraphs. The photos below show in pairs between them.</FormDescription>
            <FormMessage />
          </FormItem>
        </FormField>
      </section>

      <Separator />

      <!-- Photos -->
      <section class="grid gap-4">
        <div class="space-y-1">
          <h2 class="text-base font-semibold">Photos</h2>
          <p class="text-sm text-muted-foreground">JPG, PNG or WebP, up to {{ imageMaxMb }}MB each.</p>
        </div>

        <ul v-if="fileErrors.length" class="space-y-1 text-sm text-destructive">
          <li v-for="error in fileErrors" :key="error">{{ error }}</li>
        </ul>

        <div class="grid gap-2">
          <Label for="news-cover-input">Cover photo</Label>
          <div v-if="coverUrl" class="relative aspect-[16/9] w-full overflow-hidden rounded-lg border bg-muted">
            <img :src="coverUrl" alt="Cover photo" class="size-full object-cover" />
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              class="absolute top-2 right-2 text-destructive shadow-sm hover:text-destructive"
              aria-label="Remove the cover photo"
              :disabled="isSaving"
              @click="removeCover"
            >
              <Trash2 class="size-4" />
            </Button>
          </div>
          <Button type="button" variant="outline" class="justify-self-start" as-child :disabled="isSaving">
            <label for="news-cover-input" class="cursor-pointer" :class="{ 'pointer-events-none opacity-50': isSaving }">
              <ImagePlus class="size-4" />
              {{ coverUrl ? 'Replace cover' : 'Add cover' }}
            </label>
          </Button>
          <input id="news-cover-input" type="file" class="sr-only" :accept="imageAccept" :disabled="isSaving" @change="selectCover" />
          <p class="text-xs text-muted-foreground">Shown at the top of the article and on its card.</p>
        </div>

        <div class="grid gap-2">
          <Label for="news-photos-input">Photos in the article</Label>
          <ul v-if="photos.length" class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <li v-for="(photo, index) in photos" :key="photo.key" class="relative aspect-[3/2] overflow-hidden rounded-md border bg-muted">
              <img :src="photo.previewUrl" :alt="`Photo ${index + 1}`" class="size-full object-cover" />
              <Button
                type="button"
                variant="secondary"
                size="icon-sm"
                class="absolute top-2 right-2 text-destructive shadow-sm hover:text-destructive"
                :aria-label="`Remove photo ${index + 1}`"
                :disabled="isSaving"
                @click="removePhoto(photo.key)"
              >
                <Trash2 class="size-4" />
              </Button>
            </li>
          </ul>
          <Button type="button" variant="outline" class="justify-self-start" as-child :disabled="isSaving || !canAddPhotos">
            <label
              for="news-photos-input"
              class="cursor-pointer"
              :class="{ 'pointer-events-none opacity-50': isSaving || !canAddPhotos }"
            >
              <ImagePlus class="size-4" />
              Add photos
            </label>
          </Button>
          <input
            id="news-photos-input"
            type="file"
            class="sr-only"
            multiple
            :accept="imageAccept"
            :disabled="isSaving || !canAddPhotos"
            @change="selectPhotos"
          />
          <p class="text-xs text-muted-foreground">Up to {{ limits.photos }} photos, shown two per row in the order added.</p>
        </div>
      </section>

      <Separator />

      <!-- Publishing -->
      <section class="grid gap-4 sm:grid-cols-2">
        <h2 class="text-base font-semibold sm:col-span-2">Publishing</h2>

        <FormField v-slot="{ componentField }" name="status">
          <FormItem>
            <FormLabel>Status</FormLabel>
            <FormControl>
              <SearchSelect v-bind="componentField" :disabled="isSaving" :options="statusOptions" class="w-full" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="publishDate">
          <FormItem>
            <FormLabel>Publish date</FormLabel>
            <FormControl>
              <DatePickerField v-bind="componentField" placeholder="Pick a date" :disabled="isSaving" class="w-full" />
            </FormControl>
            <FormDescription>A future date keeps it hidden until then.</FormDescription>
            <FormMessage />
          </FormItem>
        </FormField>
      </section>

      <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" :disabled="isSaving" @click="cancel">Cancel</Button>
        <Button type="submit" :disabled="isSaving">
          <Loader2 v-if="isSaving" class="size-4 animate-spin" />
          {{ isSaving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Add Post' }}
        </Button>
      </div>
    </form>
  </div>
</template>
