<script setup lang="ts">
import { ArrowLeft, ImageUp, Loader2, Trash2, UserX } from '@lucide/vue'
import HoldButton from '@/components/HoldButton.vue'
import AccountStatusCard from '@/components/admin/AccountStatusCard.vue'
import AdminDetailsCard from '@/components/admin/AdminDetailsCard.vue'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccountDetails } from '@/composables/admin/useAccountDetails'
import { useAccountPhoto } from '@/composables/admin/useAccountPhoto'

const {
  account,
  isLoading,
  isSubmitting,
  name,
  initials,
  cards,
  saveStatus,
  canDelete,
  isDeleteOpen,
  isDeleting,
  deleteAccount,
  remindHoldToDelete,
} = useAccountDetails()

const { shownPhotoUrl, uploadedPhotoUrl, photoCaption, removeLabel, isSavingPhoto, choosePhoto, onPhotoChosen, removePhoto } =
  useAccountPhoto()
</script>

<template>
  <div class="w-full min-w-0 space-y-6 pb-12">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="{ name: 'accounts' }">
        <ArrowLeft class="size-4" />
        Back to Accounts
      </AppLink>
    </Button>

    <div v-if="isLoading && !account" class="space-y-6">
      <Skeleton class="h-40 w-full rounded-xl" />
      <Skeleton class="h-80 w-full rounded-xl" />
    </div>

    <Empty v-else-if="!account" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon"><UserX /></EmptyMedia>
        <EmptyTitle>Account not found</EmptyTitle>
        <EmptyDescription>It may have been deleted.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <template v-else>
      <Card>
        <CardContent class="flex flex-col gap-4 sm:flex-row sm:items-center">
          <!-- A Municipal PESO shows its town logo until admin uploads a picture -->
          <Avatar class="size-20 shrink-0 rounded-xl border">
            <AvatarImage v-if="shownPhotoUrl" :src="shownPhotoUrl" alt="" class="object-contain" />
            <AvatarFallback class="rounded-xl text-lg">{{ initials }}</AvatarFallback>
          </Avatar>
          <div class="min-w-0 flex-1 space-y-2">
            <h1 class="text-2xl font-bold tracking-tight break-words sm:text-3xl">{{ name }}</h1>
            <p class="text-xs text-muted-foreground">{{ photoCaption }}. JPEG, PNG or WebP, up to 2 MB.</p>
            <div class="flex flex-wrap gap-2">
              <input ref="accountPhotoInput" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" @change="onPhotoChosen">
              <Button size="sm" variant="outline" class="cursor-pointer" :disabled="isSavingPhoto" @click="choosePhoto">
                <Loader2 v-if="isSavingPhoto" class="size-4 animate-spin" />
                <ImageUp v-else class="size-4" />
                {{ uploadedPhotoUrl ? 'Change picture' : 'Upload picture' }}
              </Button>
              <Button v-if="uploadedPhotoUrl" size="sm" variant="ghost" class="cursor-pointer" :disabled="isSavingPhoto" @click="removePhoto">
                {{ removeLabel }}
              </Button>
            </div>
          </div>
          <Button v-if="canDelete" size="sm" variant="destructive" class="cursor-pointer self-start" @click="isDeleteOpen = true">
            <Trash2 class="size-4 shrink-0" />
            Delete
          </Button>
        </CardContent>
      </Card>

      <AccountStatusCard :status="account.status" :is-saving="isSubmitting" :save="saveStatus" />

      <div class="grid gap-6 lg:grid-cols-2">
        <AdminDetailsCard v-for="card in cards" :key="card.title" :title="card.title" :rows="card.rows" />
      </div>
    </template>

    <!-- core.admin_delete_account, migration 069 -->
    <AlertDialog v-model:open="isDeleteOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this account?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong class="font-medium text-foreground">{{ name }}</strong>'s login, profile, applications and uploaded files will be
            permanently deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
          <!-- Holding is the confirmation (same as ProfileDocsUpload.vue); resetAfter lets it recover if the delete fails -->
          <HoldButton
            size="sm"
            :radius="8"
            :hold-time="2000"
            :reset-after="2000"
            :disabled="isDeleting"
            done-label="Deleting..."
            background-color="var(--muted)"
            text-color="var(--foreground)"
            fill-color="var(--destructive)"
            fill-text-color="var(--background)"
            @hold="deleteAccount"
            @tap="remindHoldToDelete"
          >
            <template #icon>
              <Trash2 class="size-4 shrink-0" />
            </template>
            <template #doneIcon>
              <Loader2 class="size-4 shrink-0 animate-spin" />
            </template>
            Hold to delete
          </HoldButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
