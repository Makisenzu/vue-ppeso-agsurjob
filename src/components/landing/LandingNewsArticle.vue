<script setup lang="ts">
import { ArrowRight, CalendarDays, Newspaper, UserRound } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import NewsCard from '@/components/landing/NewsCard.vue'
import { useLandingNewsArticle } from '@/composables/landing/useLandingNewsArticle'

const {
  article,
  isLoading,
  isMissing,
  blocks,
  dateLabel,
  latestCards,
  latestFeatured,
  latestRest,
  isLatestLoading,
  relatedCards,
  office,
  allNewsTo,
} = useLandingNewsArticle()
</script>

<template>
  <div class="bg-background">
    <!-- Article on the left, Recent Stories on the right (below the article on small screens) -->
    <div
      class="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_18rem] lg:px-8 lg:py-20 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-16"
    >
      <div class="flex min-w-0 flex-col gap-8">
        <div v-if="isLoading" class="flex flex-col gap-6" aria-busy="true">
          <Skeleton class="h-4 w-32" />
          <Skeleton class="h-10 w-full" />
          <Skeleton class="h-4 w-48" />
          <Skeleton class="aspect-[16/9] w-full rounded-lg" />
          <Skeleton v-for="i in 3" :key="i" class="h-20 w-full" />
        </div>

        <Empty v-else-if="isMissing || !article" class="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Newspaper />
            </EmptyMedia>
            <EmptyTitle>Article not found</EmptyTitle>
            <EmptyDescription>It may have been removed or is not published yet.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" as-child>
              <AppLink :to="allNewsTo">See all news</AppLink>
            </Button>
          </EmptyContent>
        </Empty>

        <article v-else class="flex flex-col gap-8" aria-labelledby="news-article-title">
          <header class="flex flex-col gap-5">
            <h1
              id="news-article-title"
              class="font-['Times_New_Roman',Times,serif] text-3xl leading-tight font-bold text-balance text-foreground sm:text-4xl lg:text-5xl"
            >
              {{ article.title }}
            </h1>
            <!-- Byline under the title: author, then the date in words -->
            <p class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span class="inline-flex items-center gap-1.5">
                <UserRound class="size-4" aria-hidden="true" />
                <span class="sr-only">Author:</span>
                {{ office }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <CalendarDays class="size-4" aria-hidden="true" />
                <time :datetime="article.published_at ?? undefined">{{ dateLabel }}</time>
              </span>
            </p>
          </header>

          <img
            v-if="article.cover_url"
            :src="article.cover_url"
            :alt="article.title"
            :width="article.cover_width ?? undefined"
            :height="article.cover_height ?? undefined"
            fetchpriority="high"
            class="max-h-[32rem] w-full rounded-2xl border border-border bg-muted object-cover p-1.5"
          />

          <p
            v-if="article.summary"
            class="border-l-4 border-primary bg-muted/40 py-3 pr-4 pl-5 text-lg text-pretty text-foreground sm:text-xl"
          >
            {{ article.summary }}
          </p>

          <!-- Plain-text paragraphs (no HTML), with the photos in pairs between them -->
          <div class="flex flex-col gap-6">
            <template v-for="block in blocks" :key="block.key">
              <p
                v-if="block.kind === 'text'"
                class="text-base leading-relaxed whitespace-pre-line text-pretty text-foreground sm:text-lg"
              >
                {{ block.text }}
              </p>
              <div v-else class="grid gap-3 sm:grid-cols-2">
                <img
                  v-for="photo in block.photos"
                  :key="photo.id"
                  :src="photo.image_url"
                  :alt="`Photo from ${article.title}`"
                  :width="photo.width ?? undefined"
                  :height="photo.height ?? undefined"
                  loading="lazy"
                  class="aspect-[3/2] w-full rounded-xl border border-border bg-muted object-cover p-1"
                  :class="block.photos.length === 1 ? 'sm:col-span-2' : ''"
                />
              </div>
            </template>
          </div>
        </article>
      </div>

      <!-- Recent Stories: the newest post with its photo, then a list -->
      <aside
        v-if="isLatestLoading || latestCards.length"
        class="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24 lg:self-start"
        aria-labelledby="news-latest-title"
      >
        <h2
          id="news-latest-title"
          class="font-['Times_New_Roman',Times,serif] text-base font-bold tracking-[0.2em] text-foreground uppercase"
        >
          Recent Stories
        </h2>

        <div v-if="isLatestLoading && !latestCards.length" class="flex flex-col gap-4" aria-busy="true">
          <Skeleton class="aspect-[16/9] w-full rounded-xl" />
          <Skeleton class="h-4 w-full" />
          <Skeleton v-for="i in 4" :key="i" class="h-10 w-full" />
        </div>

        <template v-else>
          <AppLink
            v-if="latestFeatured"
            :to="latestFeatured.to"
            class="group flex flex-col gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            :aria-current="latestFeatured.isCurrent ? 'page' : undefined"
          >
            <div class="relative overflow-hidden rounded-xl bg-muted">
              <img
                v-if="latestFeatured.imageUrl"
                :src="latestFeatured.imageUrl"
                alt=""
                :width="latestFeatured.width ?? undefined"
                :height="latestFeatured.height ?? undefined"
                loading="lazy"
                class="aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div v-else class="flex aspect-[16/9] items-center justify-center text-muted-foreground">
                <Newspaper class="size-8" aria-hidden="true" />
              </div>
              <span
                class="absolute top-2 left-2 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground"
              >
                {{ latestFeatured.isCurrent ? 'Reading now' : 'Newest' }}
              </span>
            </div>
            <span class="line-clamp-3 font-semibold leading-snug text-foreground group-hover:text-primary">
              {{ latestFeatured.title }}
            </span>
            <span class="text-xs text-muted-foreground tabular-nums">{{ latestFeatured.date }}</span>
          </AppLink>

          <ul v-if="latestRest.length" class="flex flex-col divide-y divide-border border-t border-border">
            <li v-for="card in latestRest" :key="card.id">
              <AppLink
                :to="card.to"
                class="group flex py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                :aria-current="card.isCurrent ? 'page' : undefined"
              >
                <span class="flex min-w-0 flex-col gap-1">
                  <span class="line-clamp-2 text-sm leading-snug font-medium text-foreground group-hover:text-primary">
                    {{ card.title }}
                  </span>
                  <span class="text-xs text-muted-foreground tabular-nums">
                    {{ card.isCurrent ? 'Reading now' : card.date }}
                  </span>
                </span>
              </AppLink>
            </li>
          </ul>
        </template>

        <Button variant="outline" class="w-full" as-child>
          <AppLink :to="allNewsTo">
            Browse all news
            <ArrowRight class="size-4" />
          </AppLink>
        </Button>
      </aside>
    </div>

    <!-- Other recent posts -->
    <section v-if="relatedCards.length" class="border-t border-border bg-muted/30" aria-labelledby="news-related-title">
      <div class="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-14 sm:px-6 lg:px-8">
        <h2 id="news-related-title" class="text-xl font-semibold text-foreground sm:text-2xl">
          More News &amp; Updates
        </h2>
        <ul class="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="card in relatedCards" :key="card.id">
            <NewsCard :card="card" />
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>
