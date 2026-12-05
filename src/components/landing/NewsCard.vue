<script setup lang="ts">
import { Newspaper } from '@lucide/vue'
import type { NewsCardView } from '@/helpers/common/newsHelper'

// One News & Updates card: the What is PESO? section, /news and the posts under an article. Rendering only.
defineProps<{ card: NewsCardView }>()
</script>

<template>
  <AppLink
    :to="card.to"
    class="group flex flex-col gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background focus-visible:outline-none"
  >
    <div class="aspect-[3/2] w-full overflow-hidden rounded-lg bg-muted">
      <!-- The title is the link text, so the photo is decorative here -->
      <img
        v-if="card.imageUrl"
        :src="card.imageUrl"
        alt=""
        :width="card.width ?? undefined"
        :height="card.height ?? undefined"
        loading="lazy"
        class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <div v-else class="flex size-full items-center justify-center text-muted-foreground" aria-hidden="true">
        <Newspaper class="size-8" />
      </div>
    </div>
    <div class="flex flex-col gap-1.5">
      <p class="text-xs font-medium text-muted-foreground tabular-nums">{{ card.date }}</p>
      <h3 class="line-clamp-2 text-base font-semibold text-pretty text-foreground transition-colors group-hover:text-primary sm:text-lg">
        {{ card.title }}
      </h3>
      <p v-if="card.summary" class="line-clamp-2 text-sm text-pretty text-muted-foreground">{{ card.summary }}</p>
    </div>
  </AppLink>
</template>
