<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
  <Card>
    <CardHeader>
      <CardTitle>Account Status</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="flex flex-col gap-4" @submit.prevent="submit">
        <div class="flex flex-col gap-2 sm:flex-row">
          <SearchSelect v-model="selectedStatus" :options="ACCOUNT_STATUS_OPTIONS" class="w-full sm:w-60" aria-label="Account status" />
          <Button type="submit" class="cursor-pointer" :disabled="isSaving || !isChanged">
            <Loader2 v-if="isSaving" class="size-4 animate-spin" />
            Save
          </Button>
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
      </form>
    </CardContent>
  </Card>
</template>
