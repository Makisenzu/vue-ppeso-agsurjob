<script setup lang="ts">
import { ArrowLeft, Loader2 } from '@lucide/vue'
import CaptchaWidget from '@/components/CaptchaWidget.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAccountCreate } from '@/composables/admin/useAccountCreate'
import { ACCOUNT_GENDER_OPTIONS, ACCOUNT_ROLE_OPTIONS } from '@/helpers/admin/userAccountsHelper'

const {
  form,
  isPesoAccount,
  officeFields,
  isAccountReady,
  townConflict,
  emailConflict,
  hasConflict,
  addressFields,
  birthdateMin,
  birthdateMax,
  birthdateError,
  captcha,
  isSubmitting,
  submit,
} = useAccountCreate()
</script>

<template>
  <div class="w-full min-w-0 space-y-6 pb-12">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="{ name: 'accounts' }">
        <ArrowLeft class="size-4" />
        Back to Accounts
      </AppLink>
    </Button>

    <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">New Account</h1>

    <form class="space-y-6" @submit.prevent="submit">
      <Card>
        <CardContent class="divide-y">
          <section class="space-y-4 py-6 first:pt-0 last:pb-0">
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-2 sm:col-span-2">
                <Label for="account-role">Role <span class="text-destructive">*</span></Label>
                <SearchSelect id="account-role" v-model="form.role" :options="ACCOUNT_ROLE_OPTIONS" placeholder="Select role" class="w-full" />
              </div>
              <template v-if="isPesoAccount">
                <div v-for="field in officeFields" :key="field.id" class="space-y-2">
                  <Label :for="field.id">{{ field.label }} <span class="text-destructive">*</span></Label>
                  <SearchSelect
                    :id="field.id"
                    :model-value="field.value ? String(field.value) : undefined"
                    :options="field.options"
                    :disabled="field.disabled"
                    :placeholder="`Select ${field.label.toLowerCase()}`"
                    class="w-full"
                    @update:model-value="field.select(String($event))"
                  />
                </div>
                <p v-if="townConflict" class="text-sm text-destructive sm:col-span-2">
                  {{ form.geographic }} already has a Municipal PESO account.
                  <AppLink
                    v-if="townConflict.profile_id"
                    :to="{ name: 'account-details', params: { id: townConflict.profile_id } }"
                    class="font-medium underline underline-offset-4"
                  >
                    View account
                  </AppLink>
                </p>
              </template>
            </div>
          </section>

          <template v-if="isAccountReady">
            <section class="space-y-4 py-6 first:pt-0 last:pb-0">
              <h2 class="font-semibold">Account</h2>
              <div class="grid gap-4 sm:grid-cols-2">
                <div class="space-y-2">
                  <Label for="account-email">Email <span class="text-destructive">*</span></Label>
                  <Input id="account-email" v-model="form.email" type="email" autocomplete="off" :aria-invalid="!!emailConflict" required />
                  <p v-if="emailConflict" class="text-sm text-destructive">
                    This email already has an account.
                    <AppLink
                      v-if="emailConflict.profile_id"
                      :to="{ name: 'account-details', params: { id: emailConflict.profile_id } }"
                      class="font-medium underline underline-offset-4"
                    >
                      View account
                    </AppLink>
                  </p>
                </div>
                <div class="space-y-2">
                  <Label for="account-password">Password <span class="text-destructive">*</span></Label>
                  <Input id="account-password" v-model="form.password" type="password" autocomplete="new-password" required />
                </div>
                <div class="space-y-2">
                  <Label for="account-username">Username <span class="text-destructive">*</span></Label>
                  <Input id="account-username" v-model="form.username" autocomplete="off" required />
                </div>
              </div>
            </section>

            <section class="space-y-4 py-6 first:pt-0 last:pb-0">
              <h2 class="font-semibold">{{ isPesoAccount ? 'Name and Contact' : 'Personal Details' }}</h2>
              <div class="grid gap-4 sm:grid-cols-2">
                <div class="space-y-2">
                  <Label for="account-firstname">First name <span class="text-destructive">*</span></Label>
                  <Input id="account-firstname" v-model="form.firstname" required />
                </div>
                <div v-if="!isPesoAccount" class="space-y-2">
                  <Label for="account-middlename">Middle name</Label>
                  <Input id="account-middlename" v-model="form.middlename" />
                </div>
                <div class="space-y-2">
                  <Label for="account-lastname">Last name <span class="text-destructive">*</span></Label>
                  <Input id="account-lastname" v-model="form.lastname" :readonly="isPesoAccount" required />
                </div>
                <div class="space-y-2">
                  <Label for="account-contact">Contact number</Label>
                  <Input id="account-contact" v-model="form.contact_number" placeholder="09xxxxxxxxx" />
                </div>
                <div v-if="!isPesoAccount" class="space-y-2">
                  <Label for="account-gender">Gender</Label>
                  <SearchSelect id="account-gender" v-model="form.gender" :options="ACCOUNT_GENDER_OPTIONS" placeholder="Select gender" class="w-full" />
                </div>
                <div v-if="!isPesoAccount" class="space-y-2">
                  <Label for="account-birthdate">Birthdate</Label>
                  <Input
                    id="account-birthdate"
                    v-model="form.birthdate"
                    type="date"
                    :min="birthdateMin"
                    :max="birthdateMax"
                    :aria-invalid="!!birthdateError"
                  />
                  <p v-if="birthdateError" class="text-sm text-destructive">{{ birthdateError }}</p>
                </div>
                <div v-if="!isPesoAccount" class="flex flex-wrap items-center gap-6 sm:col-span-2">
                  <div class="flex items-center gap-2">
                    <Checkbox id="account-pwd" :model-value="form.is_pwd" @update:model-value="form.is_pwd = $event === true" />
                    <Label for="account-pwd" class="cursor-pointer font-normal">Person with Disability (PWD)</Label>
                  </div>
                  <div class="flex items-center gap-2">
                    <Checkbox id="account-4ps" :model-value="form.is_4ps" @update:model-value="form.is_4ps = $event === true" />
                    <Label for="account-4ps" class="cursor-pointer font-normal">4Ps beneficiary</Label>
                  </div>
                </div>
              </div>
            </section>

            <section v-if="!isPesoAccount" class="space-y-4 py-6 first:pt-0 last:pb-0">
              <h2 class="font-semibold">Address</h2>
              <div class="grid gap-4 sm:grid-cols-2">
                <div v-for="field in addressFields" :key="field.id" class="space-y-2">
                  <Label :for="field.id">{{ field.label }}</Label>
                  <SearchSelect
                    :id="field.id"
                    :model-value="field.value ? String(field.value) : undefined"
                    :options="field.options"
                    :disabled="field.disabled"
                    :placeholder="`Select ${field.label.toLowerCase()}`"
                    class="w-full"
                    @update:model-value="field.select(String($event))"
                  />
                </div>
              </div>
            </section>
          </template>
        </CardContent>
      </Card>

      <!-- Bot protection; renders nothing until Turnstile is configured -->
      <CaptchaWidget v-if="isAccountReady && captcha.isEnabled" :key="captcha.resetKey.value" v-model="captcha.token.value" />

      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline" class="cursor-pointer" :disabled="isSubmitting" as-child>
          <AppLink :to="{ name: 'accounts' }">Cancel</AppLink>
        </Button>
        <Button type="submit" class="cursor-pointer" :disabled="isSubmitting || !isAccountReady || hasConflict || !captcha.isReady.value">
          <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
          Create Account
        </Button>
      </div>
    </form>
  </div>
</template>
