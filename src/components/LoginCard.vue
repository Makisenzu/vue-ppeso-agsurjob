<script setup lang="ts">
import { useLogin } from '@/composables/common/useLogin';
import PasswordInput from '@/components/PasswordInput.vue';
import CaptchaWidget from '@/components/CaptchaWidget.vue';

const { agsurlogo, 
        pesologo,
        emailOrUsername, 
        password, 
        isLoading, 
        loginError, 
        emailError, 
        passwordError, 
        handleLogin, 
        handleGoogleLogin,
        canResendConfirmation,
        isResending,
        resendConfirmation,
        captchaToken,
        captchaResetKey,
        isCaptchaReady,
        handleCreate ,
        Card,
        CardContent,
        CardDescription,
        CardFooter,
        CardHeader,
        CardTitle,
        Avatar,
        AvatarImage,
        AvatarFallback,
        Button,
        Input,
        Label
      } = useLogin();
</script>

<template>
  <Card class="w-full max-w-sm">
    <CardHeader>
      <div class="flex items-center gap-2 mb-4">
      <Avatar class="h-14 w-14">
        <AvatarImage :src="agsurlogo" />
        <AvatarFallback>CN</AvatarFallback>
      </Avatar>

      <Avatar class="h-14 w-14">
        <AvatarImage :src="pesologo" />
        <AvatarFallback>CN</AvatarFallback>
      </Avatar>
    </div>
      <CardTitle>Login to your AGSURJOBS</CardTitle>
      <CardDescription>
        Enter your email below to login to your account
      </CardDescription>
    </CardHeader>
    <CardContent>
      <form id="login-form" @submit.prevent="handleLogin">
        <div class="grid w-full items-center gap-4">
          <div class="flex flex-col space-y-1.5">
            <Label for="email">Email</Label>
            <Input
              id="email"
              v-model="emailOrUsername"
              type="email"
              placeholder="example@example.com"
              :class="emailError ? 'border-destructive' : ''"
            />
            <p v-if="emailError" class="text-xs text-destructive">{{ emailError }}</p>
          </div>
          <div class="flex flex-col space-y-1.5">
            <div class="flex items-center">
              <Label for="password">Password</Label>
              <AppLink :to="{ name: 'forgot-password' }" class="ml-auto inline-block text-sm underline">
                Forgot your password?
              </AppLink>
            </div>
            <PasswordInput
              id="password"
              v-model="password"
              autocomplete="current-password"
              :class="passwordError ? 'border-destructive' : ''"
            />
            <p v-if="passwordError" class="text-xs text-destructive">{{ passwordError }}</p>
          </div>
          <!-- Bot protection; renders nothing until Turnstile is configured -->
          <CaptchaWidget :key="captchaResetKey" v-model="captchaToken" />
          <p v-if="loginError" class="text-sm text-destructive text-center">{{ loginError }}</p>
          <Button
            v-if="canResendConfirmation"
            type="button"
            variant="outline"
            :disabled="isResending || !isCaptchaReady"
            @click="resendConfirmation"
          >
            {{ isResending ? 'Sending…' : 'Send a new link' }}
          </Button>
        </div>
      </form>
    </CardContent>
    <CardFooter class="flex flex-col gap-2">
      <!-- The form's submit button (linked by form="login-form"), so Enter in a field logs in -->
      <Button
        type="submit"
        form="login-form"
        class="w-full bg-(--button)"
        :disabled="isLoading || !isCaptchaReady"
      >
        {{ isLoading ? 'Logging in…' : 'Login' }}
      </Button>
      <div class="my-2 flex w-full items-center gap-4 text-sm text-muted-foreground">
        <span class="h-px flex-1 bg-border" />
        or
        <span class="h-px flex-1 bg-border" />
      </div>
      <Button
        variant="outline"
        class="h-11 w-full gap-3 rounded-xl text-base font-semibold"
        :disabled="isLoading"
        @click="handleGoogleLogin"
      >
        <svg viewBox="0 0 48 48" class="size-5 shrink-0" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        Continue with Google
      </Button>
      <p class="mt-2 text-sm text-muted-foreground">
        No account yet?
        <button
          type="button"
          class="cursor-pointer font-semibold text-foreground underline underline-offset-4 hover:text-primary"
          @click="handleCreate"
        >
          Create one
        </button>
      </p>
    </CardFooter>
  </Card>
</template>