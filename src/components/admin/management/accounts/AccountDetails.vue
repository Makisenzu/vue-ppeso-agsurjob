<script setup lang="ts">
import { ImageUp, Loader2, Trash2 } from '@lucide/vue'
import HoldButton from '@/components/HoldButton.vue'
import AccountStatusForm from '@/components/admin/AccountStatusForm.vue'
import AdminDetailsCard from '@/components/admin/AdminDetailsCard.vue'
import AdminProfileLayout from '@/components/admin/AdminProfileLayout.vue'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useAccountDetails } from '@/composables/admin/useAccountDetails'
import { useAccountPhoto } from '@/composables/admin/useAccountPhoto'

const {
  account,
  isLoading,
  isSubmitting,
  name,
  initials,
  roleLabel,
  sections,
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
  <div>
    <AdminProfileLayout
      :back-to="{ name: 'accounts' }"
      back-label="Back to Accounts"
      :is-loading="isLoading"
      :is-found="!!account"
      not-found-title="Account not found"
      :name="name"
      :subtitle="roleLabel"
      :initials="initials"
      :photo-url="shownPhotoUrl"
    >
      <template #side>
        <div class="flex flex-col gap-2">
          <input ref="accountPhotoInput" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" @change="onPhotoChosen">
          <Button
            variant="outline"
            class="w-full cursor-pointer"
            title="JPEG, PNG or WebP, up to 2 MB"
            :disabled="isSavingPhoto"
            @click="choosePhoto"
          >
            <Loader2 v-if="isSavingPhoto" class="size-4 animate-spin" />
            <ImageUp v-else class="size-4" />
            {{ uploadedPhotoUrl ? 'Change picture' : 'Upload picture' }}
          </Button>
          <Button v-if="uploadedPhotoUrl" variant="ghost" class="w-full cursor-pointer" :disabled="isSavingPhoto" @click="removePhoto">
            {{ removeLabel }}
          </Button>
          <p v-if="photoCaption" class="text-center text-xs text-muted-foreground">{{ photoCaption }}</p>
        </div>
        <Separator />
        <AccountStatusForm v-if="account" :status="account.status" :is-saving="isSubmitting" :save="saveStatus" />
        <template v-if="canDelete">
          <Separator />
          <Button
            variant="ghost"
            class="w-full cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
            @click="isDeleteOpen = true"
          >
            <Trash2 class="size-4 shrink-0" />
            Delete account
          </Button>
        </template>
      </template>

      <AdminDetailsCard :sections="sections" />
    </AdminProfileLayout>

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
