<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import CaptchaWidget from '@/components/CaptchaWidget.vue'
import { useForgotPassword } from '@/composables/common/useForgotPassword'

const { email, error, isSending, sentTo, send, captchaToken, captchaResetKey, isCaptchaReady } = useForgotPassword()
</script>

<template>
  <Card class="w-full max-w-sm">
    <CardHeader>
      <CardTitle>
        <h1>{{ sentTo ? 'Check your email' : 'Forgot your password?' }}</h1>
      </CardTitle>
    </CardHeader>

    <CardContent v-if="sentTo">
      <p class="text-sm break-words" role="status">
        If {{ sentTo }} has an account, a reset link is on its way. Check your spam folder too.
      </p>
    </CardContent>
    <CardContent v-else>
      <form id="forgot-password-form" class="grid gap-4" novalidate @submit.prevent="send">
        <div class="grid gap-1.5">
          <Label for="forgot-email">Email</Label>
          <Input
            id="forgot-email"
            v-model="email"
            type="email"
            autocomplete="email"
            placeholder="example@example.com"
            class="max-sm:h-11"
            :aria-invalid="!!error"
          />
          <p v-if="error" class="text-xs text-destructive" role="alert">{{ error }}</p>
        </div>
        <CaptchaWidget :key="captchaResetKey" v-model="captchaToken" />
      </form>
    </CardContent>

    <CardFooter class="flex flex-col gap-2">
      <Button
        v-if="!sentTo"
        type="submit"
        form="forgot-password-form"
        class="w-full bg-(--button) max-sm:h-11"
        :disabled="isSending || !isCaptchaReady"
      >
        <Loader2 v-if="isSending" class="size-4 shrink-0 animate-spin" />
        {{ isSending ? 'Sending...' : 'Send reset link' }}
      </Button>
      <Button as-child variant="ghost" class="w-full max-sm:h-11">
        <AppLink :to="{ name: 'login' }">Back to login</AppLink>
      </Button>
    </CardFooter>
  </Card>
</template>
