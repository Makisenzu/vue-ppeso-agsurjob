<script setup lang="ts">
import { ArrowLeft, UserX } from '@lucide/vue'
import type { RouteLocationRaw } from 'vue-router'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'

/** One account on Admin › Accounts and Directory: picture, name and actions beside the details, like the Account page (PesoAccount.vue) */
defineProps<{
  backTo: RouteLocationRaw
  backLabel: string
  isLoading: boolean
  isFound: boolean
  notFoundTitle: string
  name: string
  subtitle: string
  initials: string
  photoUrl: string | null
}>()

defineSlots<{ side(): unknown; default(): unknown }>()
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-7xl space-y-6 pb-12">
    <Button variant="ghost" size="sm" class="-ml-2" as-child>
      <AppLink :to="backTo">
        <ArrowLeft class="size-4" />
        {{ backLabel }}
      </AppLink>
    </Button>

    <div v-if="isLoading && !isFound" class="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <Skeleton class="mx-auto size-48 rounded-full lg:col-span-3" />
      <Skeleton class="h-96 w-full rounded-xl lg:col-span-9" />
    </div>

    <Empty v-else-if="!isFound" class="border">
      <EmptyHeader>
        <EmptyMedia variant="icon"><UserX /></EmptyMedia>
        <EmptyTitle>{{ notFoundTitle }}</EmptyTitle>
        <EmptyDescription>It may have been deleted.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <div v-else class="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <aside class="min-w-0 lg:col-span-3">
        <div class="mx-auto flex max-w-sm flex-col gap-5 lg:sticky lg:top-6">
          <Avatar class="mx-auto size-48 border-[3px] border-border shadow-lg ring-4 ring-primary/5">
            <AvatarImage v-if="photoUrl" :src="photoUrl" alt="" class="object-cover" />
            <AvatarFallback class="bg-primary text-4xl font-semibold text-primary-foreground">{{ initials }}</AvatarFallback>
          </Avatar>
          <div class="space-y-1 text-center">
            <h1 class="text-xl font-semibold break-words">{{ name }}</h1>
            <p class="text-sm break-words text-muted-foreground">{{ subtitle }}</p>
          </div>
          <slot name="side" />
        </div>
      </aside>
      <div class="min-w-0 space-y-6 lg:col-span-9">
        <slot />
      </div>
    </div>
  </div>
</template>
