<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { RouterView } from 'vue-router'
import ToastAlert from '@/components/ToastAlert.vue'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePrivacyNoticeModal } from '@/composables/common/usePrivacyNoticeModal'
import { useAccountCheck } from '@/composables/common/useAccountCheck'
import { PRIVACY_NOTICE_VERSION } from '@/types/common/privacy'
import { formatPrivacyDate } from '@/helpers/common/privacyHelper'

// Loaded the first time the notice is opened
const PrivacyNoticeContent = defineAsyncComponent(() => import('@/components/PrivacyNoticeContent.vue'))

useAccountCheck()

const { isOpen: isPrivacyNoticeOpen } = usePrivacyNoticeModal()
const privacyEffectiveOn = formatPrivacyDate(`${PRIVACY_NOTICE_VERSION}T00:00:00`)
</script>

<template>
  <RouterView v-slot="{ Component }">
    <transition name="fade" mode="out-in">
      <component :is="Component" />
    </transition>
  </RouterView>
  <ToastAlert />

  <!-- Privacy Notice: the header and Close stay put, the text scrolls -->
  <Dialog v-model:open="isPrivacyNoticeOpen">
    <DialogContent class="flex max-h-[85dvh] flex-col gap-0 p-0 sm:max-w-2xl" @open-auto-focus.prevent>
      <DialogHeader class="border-b px-5 py-4 pr-14 text-left sm:px-6">
        <DialogTitle class="text-lg font-semibold">Privacy Notice</DialogTitle>
        <DialogDescription>Effective {{ privacyEffectiveOn }}</DialogDescription>
      </DialogHeader>
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-6" tabindex="0" role="region" aria-label="Privacy Notice">
        <PrivacyNoticeContent />
      </div>
      <DialogFooter class="m-0 border-t px-5 py-3 sm:px-6">
        <DialogClose as-child>
          <Button variant="outline" class="max-sm:h-11">Close</Button>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>