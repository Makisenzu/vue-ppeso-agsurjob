<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAccountStatusForm } from '@/composables/admin/useAccountStatusForm'
import { ACCOUNT_STATUS_OPTIONS } from '@/helpers/admin/userAccountsHelper'

const props = defineProps<{
  status: string | null
  isSaving: boolean
  save: (status: string, remarks: string | null) => Promise<void>
}>()

const { selectedStatus, remarks, remarksError, isRemarksRequired, isChanged, submit } = useAccountStatusForm(props)
</script>

<template>
  <!-- Remarks and Save appear only once another status is picked -->
  <form class="flex flex-col gap-3" @submit.prevent="submit">
    <div class="space-y-2">
      <Label for="account-status">Account status</Label>
      <SearchSelect id="account-status" v-model="selectedStatus" :options="ACCOUNT_STATUS_OPTIONS" class="w-full" />
    </div>
    <div v-if="isRemarksRequired && isChanged" class="space-y-2">
      <Label for="account-status-remarks">Remarks <span class="text-destructive">*</span></Label>
      <Textarea
        id="account-status-remarks"
        v-model="remarks"
        rows="3"
        placeholder="Explain why, so the user knows what to fix"
        :aria-invalid="!!remarksError"
      />
      <p v-if="remarksError" class="text-sm text-destructive">{{ remarksError }}</p>
    </div>
    <Button v-if="isChanged" type="submit" class="w-full cursor-pointer" :disabled="isSaving">
      <Loader2 v-if="isSaving" class="size-4 animate-spin" />
      Save
    </Button>
  </form>
</template>
