<script setup lang="ts">
import { ArrowRight, CalendarDays, Newspaper } from '@lucide/vue'
import type { NewsCardView } from '@/helpers/common/newsHelper'

// One News & Updates card: the What is PESO? section, /news and the posts under an article. Rendering only.
defineProps<{ card: NewsCardView }>()
</script>

<template>
  <AppLink
    :to="card.to"
    class="group flex h-full flex-col gap-4 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background focus-visible:outline-none"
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
    <div class="flex flex-1 flex-col gap-2">
      <h3
        class="line-clamp-2 text-lg leading-snug font-bold text-pretty text-foreground transition-colors group-hover:text-primary sm:text-xl"
      >
        {{ card.title }}
      </h3>
      <p class="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <CalendarDays class="size-4" aria-hidden="true" />
        {{ card.date }}
      </p>
      <p v-if="card.excerpt" class="line-clamp-3 text-sm leading-relaxed text-pretty text-muted-foreground">
        {{ card.excerpt }}
      </p>
      <span class="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-medium text-primary">
        Read more
        <ArrowRight
          class="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </span>
    </div>
  </AppLink>
</template>
