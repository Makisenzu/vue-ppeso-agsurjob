<script setup lang="ts">
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import CustomBreadcrumbs from '@/components/CustomBreadcrumbs.vue'
import ProfileSidebar from '@/components/applicant/Profile/ProfileSidebar.vue'
import { usePesoAccount } from '@/composables/peso/usePesoAccount'

const {
  displayName,
  userInitials,
  username,
  email,
  phone,
  location,
  joinedDate,
  media,
  profileId,
  fallbackAvatarUrl,
  accountDetails,
  roleLabel,
  office,
} = usePesoAccount()
</script>

<template>
  <!-- Same layout as the employer Account page (EmployerAccount.vue); shared by Provincial PESO, Municipal PESO and Admin -->
  <div class="mx-auto w-full min-w-0 max-w-7xl flex-1 px-0 sm:px-6 lg:px-8">
    <div class="mb-4 sm:mb-6">
      <CustomBreadcrumbs />
    </div>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="min-w-0 lg:col-span-3">
        <div class="lg:sticky lg:top-20">
          <ProfileSidebar
            :display-name="displayName"
            :user-initials="userInitials"
            :username="username"
            bio=""
            :email="email"
            :phone="phone"
            :location="location"
            :joined-date="joinedDate"
            employment-status=""
            :is4ps="false"
            :is-pwd="false"
            :media="media"
            :profile-id="profileId"
            :fallback-avatar-url="fallbackAvatarUrl"
            :is-own-profile="true"
            hide-share
          />
        </div>
      </div>

      <div class="min-w-0 space-y-6 lg:col-span-9">
        <Card>
          <CardHeader>
            <CardTitle>Account Details</CardTitle>
            <CardDescription>Your sign-in details.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div v-for="row in accountDetails" :key="row.label" class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ row.label }}</dt>
                <dd class="truncate text-sm font-medium text-foreground" :title="row.value">{{ row.value || '—' }}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Office</CardTitle>
            <CardDescription>{{ office.note }}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div class="min-w-0">
                <dt class="text-xs text-muted-foreground">Office</dt>
                <dd class="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
                  <span class="truncate" :title="office.name">{{ office.name }}</span>
                  <Badge variant="outline" class="shrink-0">{{ roleLabel }}</Badge>
                </dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-muted-foreground">Coverage</dt>
                <dd class="truncate text-sm font-medium text-foreground" :title="office.coverage">{{ office.coverage }}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  </div>
</template>
