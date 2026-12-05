<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import NewsCard from '@/components/landing/NewsCard.vue'
import { useLandingLatestNews } from '@/composables/landing/useLandingNews'

const { title, description, cards, isLoading, isVisible, allNewsTo } = useLandingLatestNews()
</script>

<template>
  <!-- Latest News & Updates on the What is PESO? page, managed in Publications (Administrative Support Unit); hidden while there are none -->
  <section v-if="isVisible" class="flex flex-col gap-10" aria-labelledby="peso-news-title">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-col gap-3">
        <!-- Same Times New Roman treatment as the other landing headings (DESIGN.md exception) -->
        <h2
          id="peso-news-title"
          class="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-[0.15em] text-foreground uppercase sm:text-3xl lg:tracking-[0.2em]"
        >
          {{ title }}
        </h2>
        <p class="max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{{ description }}</p>
      </div>
      <Button variant="outline" class="self-start sm:self-auto" as-child>
        <AppLink :to="allNewsTo">
          View all news
          <ArrowRight class="size-4" />
        </AppLink>
      </Button>
    </div>

    <div v-if="isLoading && !cards.length" class="grid gap-8 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      <div v-for="i in 3" :key="i" class="flex flex-col gap-3">
        <Skeleton class="aspect-[3/2] w-full rounded-lg" />
        <Skeleton class="h-3 w-24" />
        <Skeleton class="h-5 w-full" />
      </div>
    </div>
    <ul v-else class="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="card in cards" :key="card.id">
        <NewsCard :card="card" />
      </li>
    </ul>
  </section>
</template>
