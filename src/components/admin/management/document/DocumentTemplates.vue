<script setup lang="ts">
import { AlertCircle, Download, Loader2, Plus, Search, SquarePen, Trash2, Upload, X } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import { useDocumentTemplates } from '@/composables/admin/useDocumentTemplates'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'

const {
  filteredTemplates,
  isLoading,
  isSubmitting,
  searchQuery,
  selectedCategory,
  selectedTargetRole,
  categories,
  targetRoles,
  isFormModalOpen,
  isDeleteModalOpen,
  editingTemplate,
  deletingTemplate,
  isDraggingOverPage,
  isDraggingOverModal,
  isFiltered,
  clearFilters,
  roleLabel,
  getCard,
  getSwipeActions,
  errorMessage,
  formTitle,
  formDescription,
  formCategory,
  formTargetRole,
  formIsActive,
  selectedFile,
  fileInputRef,
  openCreateModal,
  openEditModal,
  openDeleteModal,
  handleFileChange,
  handlePageDragEnter,
  handlePageDragLeave,
  handlePageDragOver,
  handlePageDrop,
  handleModalDragEnter,
  handleModalDragLeave,
  handleModalDrop,
  handleSaveTemplate,
  handleDeleteTemplate,
  getFileExtension,
  toggleStatus,
  downloadTemplate,
  formatBytes,
  formatDate,
} = useDocumentTemplates()
</script>

<template>
  <!-- Main View Container: Captures full page drag & drop -->
  <div 
    class="relative flex min-h-[80vh] flex-col gap-6 pb-12"
    @dragenter="handlePageDragEnter"
    @dragleave="handlePageDragLeave"
    @dragover="handlePageDragOver"
    @drop="handlePageDrop"
  >
    <!-- Full Screen Drag & Drop Overlay Indicator -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div 
        v-if="isDraggingOverPage" 
        class="pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center bg-background/85 backdrop-blur-md rounded-xl border-2 border-dashed border-primary"
      >
        <div class="flex flex-col items-center gap-3 p-6 text-center animate-bounce">
          <div class="p-4 rounded-full bg-primary/10 text-primary">
            <Upload class="h-10 w-10" />
          </div>
          <h3 class="text-xl font-bold tracking-tight">Drop file to upload template</h3>
        </div>
      </div>
    </Transition>

    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Document Templates</h1>
        <p class="text-sm text-muted-foreground">Drop a file anywhere on this page to upload it.</p>
      </div>
      <Button size="sm" class="cursor-pointer self-start sm:self-auto" @click="openCreateModal()">
        <Plus class="size-4 shrink-0" />
        Upload Template
      </Button>
    </div>

    <Alert v-if="errorMessage" variant="destructive">
      <AlertCircle />
      <AlertTitle>Something went wrong</AlertTitle>
      <AlertDescription>{{ errorMessage }}</AlertDescription>
    </Alert>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div class="relative sm:col-span-2">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="searchQuery" placeholder="Search template or file..." class="pr-9 pl-8" aria-label="Search templates" />
        <Button
          v-if="searchQuery"
          variant="ghost"
          size="icon"
          class="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer"
          aria-label="Clear search"
          @click="searchQuery = ''"
        >
          <X class="size-4 shrink-0" />
        </Button>
      </div>
      <SearchSelect
        v-model="selectedCategory"
        :options="[{ value: 'all', label: 'All categories' }, ...categories]"
        class="w-full"
        aria-label="Filter by category"
      />
      <SearchSelect v-model="selectedTargetRole" :options="targetRoles" class="w-full" aria-label="Filter by users" />
    </div>

    <Card class="gap-0 py-0">
      <CardContent class="p-0">
        <div class="flex items-center justify-between gap-2 border-b px-4 py-3 text-sm">
          <span class="text-muted-foreground">{{ filteredTemplates.length }} template{{ filteredTemplates.length === 1 ? '' : 's' }}</span>
          <Button v-if="isFiltered" variant="ghost" size="sm" class="h-7 cursor-pointer text-muted-foreground" @click="clearFilters">Clear filters</Button>
        </div>

        <!-- Mobile: cards -->
        <SwipeCardList
          class="p-3 md:hidden"
          :items="filteredTemplates"
          :item-key="(tmpl) => tmpl.id"
          :card="getCard"
          :actions="getSwipeActions"
          :loading="isLoading"
        >
          <template #empty>
            <p class="py-8 text-center text-sm text-muted-foreground">{{ isFiltered ? 'No templates match the filters.' : 'No templates yet.' }}</p>
          </template>
        </SwipeCardList>

        <!-- Desktop: table -->
        <div class="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader class="bg-muted/40">
              <TableRow>
                <TableHead class="text-left">Template</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>For</TableHead>
                <TableHead>File</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <template v-if="isLoading && filteredTemplates.length === 0">
                <TableRow v-for="i in 5" :key="i">
                  <TableCell colspan="7"><Skeleton class="h-8 w-full" /></TableCell>
                </TableRow>
              </template>

              <TableRow v-else-if="filteredTemplates.length === 0">
                <TableCell colspan="7" class="h-32 text-center text-sm text-muted-foreground">
                  {{ isFiltered ? 'No templates match the filters.' : 'No templates yet.' }}
                </TableCell>
              </TableRow>

              <template v-else>
                <TableRow v-for="tmpl in filteredTemplates" :key="tmpl.id">
                  <TableCell class="max-w-72 py-3 text-left">
                    <div class="grid gap-0.5">
                      <span class="truncate font-medium">{{ tmpl.title }}</span>
                      <span v-if="tmpl.description" class="truncate text-xs text-muted-foreground" :title="tmpl.description">{{ tmpl.description }}</span>
                    </div>
                  </TableCell>
                  <TableCell class="py-3"><Badge variant="outline">{{ tmpl.category || 'General' }}</Badge></TableCell>
                  <TableCell class="py-3 text-sm">{{ roleLabel(tmpl.target_role) }}</TableCell>
                  <TableCell class="py-3">
                    <div v-if="tmpl.file_name" class="mx-auto grid max-w-48 gap-0.5">
                      <span class="truncate text-sm" :title="tmpl.file_name">{{ tmpl.file_name }}</span>
                      <span class="text-xs text-muted-foreground">{{ getFileExtension(tmpl) }} · {{ formatBytes(tmpl.file_size) }}</span>
                    </div>
                    <span v-else class="text-sm text-muted-foreground">No file</span>
                  </TableCell>
                  <TableCell class="py-3">
                    <Switch
                      :model-value="!!tmpl.is_active"
                      :aria-label="`${tmpl.title} is active`"
                      @update:model-value="toggleStatus(tmpl)"
                    />
                  </TableCell>
                  <TableCell class="py-3 text-sm tabular-nums">{{ formatDate(tmpl.created_at) }}</TableCell>
                  <TableCell class="py-3">
                    <div class="flex items-center justify-center gap-1">
                      <Button v-if="tmpl.file_path" variant="ghost" size="icon" class="size-8 cursor-pointer" title="Download" aria-label="Download" @click="downloadTemplate(tmpl)">
                        <Download class="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" class="size-8 cursor-pointer" title="Edit" aria-label="Edit" @click="openEditModal(tmpl)">
                        <SquarePen class="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        class="size-8 cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
                        title="Delete"
                        aria-label="Delete"
                        @click="openDeleteModal(tmpl)"
                      >
                        <Trash2 class="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              </template>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <!-- Create / edit -->
    <Sheet v-model:open="isFormModalOpen">
      <SheetContent class="flex h-full flex-col p-0 sm:max-w-lg" :aria-describedby="undefined">
        <form class="contents" @submit.prevent="handleSaveTemplate">
          <SheetHeader class="shrink-0 px-6 pt-6 pb-2">
            <SheetTitle>{{ editingTemplate ? 'Edit Template' : 'Upload Template' }}</SheetTitle>
          </SheetHeader>
          <div class="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <!-- Title -->
          <div class="space-y-2">
            <Label for="title">Title <span class="text-destructive">*</span></Label>
            <Input id="title" v-model="formTitle" placeholder="e.g., Standard Application Form" required />
          </div>

          <!-- Description -->
          <div class="space-y-2">
            <Label for="description">Description</Label>
            <Textarea id="description" v-model="formDescription" placeholder="Brief description of when to use this template..." rows="3" />
          </div>

          <!-- Category + Target Role -->
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label for="category">Category</Label>
              <SearchSelect id="category" v-model="formCategory" :options="categories" class="w-full" />
            </div>

            <div class="space-y-2">
              <Label for="target_role">For</Label>
              <SearchSelect
                v-model="formTargetRole"
                :options="targetRoles"
                id="target_role"
                class="w-full"
              />
            </div>
          </div>

          <!-- Active Status -->
          <div class="flex items-center justify-between rounded-lg border p-3">
            <div class="space-y-0.5">
              <Label for="is_active" class="cursor-pointer">Active</Label>
              <p class="text-xs text-muted-foreground">
                Users can see and download it.
              </p>
            </div>
            <Switch
              id="is_active"
              v-model="formIsActive"
            />
          </div>

          <!-- Modal File Drop Area -->
          <div class="space-y-2">
            <Label for="file">
              Template File {{ editingTemplate ? '(Optional — replaces current)' : '' }}
              <span v-if="!editingTemplate" class="text-destructive"> *</span>
            </Label>
            
            <div 
              class="border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-all duration-150"
              :class="[
                isDraggingOverModal
                  ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                  : 'border-border hover:bg-muted/50 hover:border-muted-foreground/40'
              ]"
              @dragenter="handleModalDragEnter"
              @dragleave="handleModalDragLeave"
              @dragover="handlePageDragOver"
              @drop="handleModalDrop"
              @click="fileInputRef?.click()"
            >
              <input
                ref="fileInputRef"
                id="file"
                type="file"
                class="hidden"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.xlsx"
                @change="handleFileChange"
              />

              <Upload 
                class="mx-auto h-8 w-8 mb-2 transition-transform duration-200"
                :class="isDraggingOverModal ? 'text-primary scale-110' : 'text-muted-foreground'" 
              />

              <div v-if="selectedFile" class="text-sm font-medium text-primary">
                {{ selectedFile.name }} ({{ formatBytes(selectedFile.size) }})
              </div>
              <div v-else-if="editingTemplate?.file_name" class="text-sm text-muted-foreground">
                Current: <span class="font-medium text-foreground">{{ editingTemplate.file_name }}</span> · Click or drop to replace
              </div>
              <div v-else class="text-sm text-muted-foreground">
                <span class="font-semibold text-foreground">Click to browse</span> or drag & drop file here
                <p class="text-xs text-muted-foreground mt-1">Supported: PDF, DOC, DOCX, XLSX, PNG, JPG</p>
              </div>
            </div>
          </div>

          </div>
          <SheetFooter class="shrink-0 flex-row justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" class="cursor-pointer" @click="isFormModalOpen = false">Cancel</Button>
            <Button type="submit" class="cursor-pointer" :disabled="isSubmitting || (!editingTemplate && !selectedFile)">
              <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
              {{ editingTemplate ? 'Save' : 'Upload' }}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>

    <AlertDialog v-model:open="isDeleteModalOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this template?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong class="font-medium text-foreground">{{ deletingTemplate?.title }}</strong> and its file will be permanently deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isSubmitting">Cancel</AlertDialogCancel>
          <Button variant="destructive" class="cursor-pointer" :disabled="isSubmitting" @click="handleDeleteTemplate">
            <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
