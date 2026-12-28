<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import PasswordInput from '@/components/PasswordInput.vue'
import { useResetPassword } from '@/composables/common/useResetPassword'

const { isLinkValid, email, isSaving, saveError, save, minPasswordLength } = useResetPassword()
</script>

<template>
  <Card class="w-full max-w-sm">
    <CardHeader>
      <CardTitle>
        <h1>{{ isLinkValid ? 'Set a new password' : 'This link has expired' }}</h1>
      </CardTitle>
    </CardHeader>

    <template v-if="isLinkValid">
      <CardContent>
        <form id="reset-password-form" class="grid gap-4" novalidate @submit="save">
          <!-- For password managers: which account the new password belongs to -->
          <input type="email" :value="email" autocomplete="username" class="hidden" readonly tabindex="-1" aria-hidden="true">
          <FormField v-slot="{ componentField }" name="password">
            <FormItem>
              <FormLabel>New password (at least {{ minPasswordLength }} characters)</FormLabel>
              <FormControl>
                <PasswordInput v-bind="componentField" autocomplete="new-password" class="max-sm:h-11" :disabled="isSaving" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" name="confirm_password">
            <FormItem>
              <FormLabel>Confirm new password</FormLabel>
              <FormControl>
                <PasswordInput v-bind="componentField" autocomplete="new-password" class="max-sm:h-11" :disabled="isSaving" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <p v-if="saveError" class="text-sm text-destructive" role="alert">{{ saveError }}</p>
        </form>
      </CardContent>
      <CardFooter>
        <Button type="submit" form="reset-password-form" class="w-full bg-(--button) max-sm:h-11" :disabled="isSaving">
          <Loader2 v-if="isSaving" class="size-4 shrink-0 animate-spin" />
          {{ isSaving ? 'Saving...' : 'Save password' }}
        </Button>
      </CardFooter>
    </template>

    <CardFooter v-else class="flex flex-col gap-2">
      <Button as-child class="w-full bg-(--button) max-sm:h-11">
        <AppLink :to="{ name: 'forgot-password' }">Send a new link</AppLink>
      </Button>
      <Button as-child variant="ghost" class="w-full max-sm:h-11">
        <AppLink :to="{ name: 'login' }">Back to login</AppLink>
      </Button>
    </CardFooter>
  </Card>
</template>
