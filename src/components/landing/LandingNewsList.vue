<script setup lang="ts">
import { ArrowRight, CalendarDays, Newspaper } from '@lucide/vue'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import NewsCard from '@/components/landing/NewsCard.vue'
import { useLandingNewsList } from '@/composables/landing/useLandingNews'

const { title, cards, featured, rest, isLoading } = useLandingNewsList()
</script>

<template>
  <section aria-labelledby="news-list-title" class="bg-background">
    <!-- No visible heading: the page opens straight on the newest post; the title stays for screen readers -->
    <h1 id="news-list-title" class="sr-only">{{ title }}</h1>

    <Skeleton v-if="isLoading && !cards.length" class="min-h-[70svh] w-full rounded-none lg:min-h-[78svh]" />
    <!-- The newest post as a full-bleed hero right under the header: its photo edge to edge, the text over a dark fade -->
    <AppLink
      v-else-if="featured"
      :to="featured.to"
      class="group relative isolate flex min-h-[70svh] w-full items-end overflow-hidden bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset lg:min-h-[78svh]"
    >
      <img
        v-if="featured.imageUrl"
        :src="featured.imageUrl"
        alt=""
        :width="featured.width ?? undefined"
        :height="featured.height ?? undefined"
        fetchpriority="high"
        class="absolute inset-0 -z-10 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <div
        v-else
        class="absolute inset-0 -z-10 flex items-center justify-center text-muted-foreground"
        aria-hidden="true"
      >
        <Newspaper class="size-12" />
      </div>
      <div
        class="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent"
        aria-hidden="true"
      />

      <div class="mx-auto w-full max-w-7xl px-4 pt-24 pb-10 text-white sm:px-6 sm:pb-14 lg:px-8 lg:pb-16">
        <div class="flex max-w-3xl flex-col gap-3 sm:gap-4">
          <h2
            class="font-['Times_New_Roman',Times,serif] text-3xl leading-tight font-bold text-balance sm:text-4xl lg:text-5xl"
          >
            {{ featured.title }}
          </h2>
          <p class="inline-flex items-center gap-1.5 text-sm text-white/80">
            <CalendarDays class="size-4" aria-hidden="true" />
            {{ featured.date }}
          </p>
          <p
            v-if="featured.excerpt"
            class="line-clamp-2 text-base leading-relaxed text-pretty text-white/85 sm:line-clamp-3 sm:text-lg"
          >
            {{ featured.excerpt }}
          </p>
          <span class="inline-flex items-center gap-1.5 pt-1 text-sm font-semibold">
            Read the story
            <ArrowRight
              class="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </AppLink>

    <!-- The other posts; the padded block is left out when the hero is the only post -->
    <div
      v-if="isLoading || !cards.length || rest.length"
      class="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24"
    >
      <div v-if="isLoading && !cards.length" class="grid gap-8 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        <div v-for="i in 3" :key="i" class="flex flex-col gap-3">
          <Skeleton class="aspect-[3/2] w-full rounded-lg" />
          <Skeleton class="h-5 w-full" />
          <Skeleton class="h-3 w-32" />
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
        <li v-for="card in rest" :key="card.id">
          <NewsCard :card="card" />
        </li>
      </ul>
    </div>
  </section>
</template>
