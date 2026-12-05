<script setup lang="ts">
import { Newspaper } from '@lucide/vue'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import NewsCard from '@/components/landing/NewsCard.vue'
import { useLandingNewsList } from '@/composables/landing/useLandingNews'

const { title, cards, isLoading } = useLandingNewsList()
</script>

<template>
  <section aria-labelledby="news-list-title" class="bg-background">
    <div class="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
      <!-- No visible heading: the page opens straight on the cards; the title stays for screen readers -->
      <h1 id="news-list-title" class="sr-only">{{ title }}</h1>

      <div v-if="isLoading && !cards.length" class="grid gap-8 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        <div v-for="i in 6" :key="i" class="flex flex-col gap-3">
          <Skeleton class="aspect-[3/2] w-full rounded-lg" />
          <Skeleton class="h-3 w-24" />
          <Skeleton class="h-5 w-full" />
        </div>
      </div>

      <Empty v-else-if="!cards.length" class="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Newspaper />
          </EmptyMedia>
          <EmptyTitle>No news yet</EmptyTitle>
          <EmptyDescription>Check back soon for activities and announcements.</EmptyDescription>
        </EmptyHeader>
      </Empty>

      <ul v-else class="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="card in cards" :key="card.id">
          <NewsCard :card="card" />
        </li>
      </ul>
    </div>
  </section>
</template>
