<script setup lang="ts">
import { Check, Copy, Loader2, TriangleAlert } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import DatePickerField from '@/components/DatePickerField.vue'
import ApiPermissionMatrix from './ApiPermissionMatrix.vue'
import { useApiKeyCreate } from '@/composables/admin/useApiKeyCreate'

const {
  catalog,
  isLoadingCatalog,
  isSaving,
  name,
  nameError,
  expiresOn,
  minExpiry,
  permissions,
  hasPersonalData,
  createdKey,
  isCopied,
  setPermissions,
  submit,
  copyKey,
  openCreatedKey,
} = useApiKeyCreate()
</script>

<template>
  <div class="w-full min-w-0 space-y-6 pb-12">
    <div class="flex flex-col gap-1">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">New API key</h1>
      <p class="text-sm text-muted-foreground">Name the system and tick the endpoints it may call.</p>
    </div>

    <!-- Shown once: only the hash is stored -->
    <template v-if="createdKey">
      <Alert class="border-emerald-500/40">
        <Check class="size-4" />
        <AlertTitle>Copy this key now</AlertTitle>
        <AlertDescription>It is shown only once. If it is lost, revoke it and create a new one.</AlertDescription>
      </Alert>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
        <code class="min-w-0 flex-1 break-all rounded-md border bg-muted px-3 py-2 font-mono text-sm select-all">{{ createdKey.apiKey }}</code>
        <Button variant="outline" @click="copyKey">
          <Check v-if="isCopied" class="size-4" />
          <Copy v-else class="size-4" />
          {{ isCopied ? 'Copied' : 'Copy' }}
        </Button>
      </div>
      <div class="flex justify-end">
        <Button @click="openCreatedKey">Done</Button>
      </div>
    </template>

    <template v-else>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-2">
          <Label for="api-key-name">Name</Label>
          <Input id="api-key-name" v-model="name" maxlength="100" placeholder="e.g. DOLE PhilJobNet sync" :disabled="isSaving" />
          <p v-if="nameError" class="text-sm text-destructive">{{ nameError }}</p>
        </div>
        <div class="flex flex-col gap-2">
          <Label>Expires</Label>
          <DatePickerField v-model="expiresOn" :min="minExpiry" placeholder="Never" :disabled="isSaving" />
          <p class="text-xs text-muted-foreground">Leave empty for a key that doesn't expire.</p>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <h2 class="text-sm font-semibold">Endpoints</h2>
        <div v-if="isLoadingCatalog" class="flex flex-col gap-2">
          <Skeleton v-for="n in 6" :key="n" class="h-10 w-full" />
        </div>
        <ApiPermissionMatrix v-else :catalog="catalog" :model-value="permissions" :disabled="isSaving" @update:model-value="setPermissions" />
      </div>

      <Alert v-if="hasPersonalData" class="border-amber-500/40">
        <TriangleAlert class="size-4" />
        <AlertTitle>This key reaches personal data</AlertTitle>
        <AlertDescription>
          Under the Data Privacy Act, sharing personal data with another system needs a data sharing or processing
          agreement and a line in the Privacy Notice. Every call is logged in the audit trail.
        </AlertDescription>
      </Alert>

      <div class="flex justify-end gap-2">
        <Button variant="outline" as-child>
          <AppLink :to="{ name: 'admin-api-keys' }">Cancel</AppLink>
        </Button>
        <Button :disabled="isSaving || isLoadingCatalog" @click="submit">
          <Loader2 v-if="isSaving" class="size-4 animate-spin" />
          {{ isSaving ? 'Creating...' : 'Create key' }}
        </Button>
      </div>
    </template>
  </div>
</template>
