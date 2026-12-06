<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton'
import Masonry from '@/components/Masonry.vue'
import LandingNews from '@/components/landing/LandingNews.vue'
import LandingMunicipalPesos from '@/components/landing/LandingMunicipalPesos.vue'
import { useLandingWhatIsPeso } from '@/composables/landing/useLandingWhatIsPeso'

const {
  title,
  definition,
  purpose,
  laws,
  services,
  achievementsTitle,
  achievementsDescription,
  achievementItems,
  isAchievementsLoading,
} = useLandingWhatIsPeso()
</script>

<template>
  <section id="what-is-peso" aria-labelledby="what-is-peso-title" class="scroll-mt-16 bg-background">
    <div class="mx-auto flex max-w-7xl flex-col gap-20 px-4 py-16 sm:px-6 sm:py-20 lg:gap-24 lg:px-8 lg:py-24">
      <div class="grid gap-12 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <!-- Definition stays in view beside the services on desktop -->
        <div class="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <!-- Same Times New Roman treatment as the other landing headings (DESIGN.md exception) -->
          <h2
            id="what-is-peso-title"
            class="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-[0.15em] text-foreground uppercase sm:text-3xl lg:tracking-[0.2em]"
          >
            {{ title }}
          </h2>

          <p class="text-base text-pretty text-foreground sm:text-lg">{{ definition }}</p>
          <p class="text-base text-pretty text-muted-foreground sm:text-lg">{{ purpose }}</p>

          <dl class="flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-6">
            <div v-for="law in laws" :key="law.code" class="flex flex-col">
              <dt class="text-sm font-semibold text-foreground">{{ law.code }}</dt>
              <dd class="text-sm text-muted-foreground">{{ law.title }}</dd>
            </div>
          </dl>
        </div>

        <!-- Ruled rows instead of icon cards, in the order an applicant usually meets them -->
        <ol class="flex flex-col" aria-label="PESO services">
          <li v-for="service in services" :key="service.name" class="border-t border-border py-6 last:border-b">
            <div class="flex flex-col gap-1">
              <h3 class="text-base font-semibold text-foreground sm:text-lg">{{ service.name }}</h3>
              <p class="text-sm text-pretty text-muted-foreground sm:text-base">{{ service.description }}</p>
            </div>
          </li>
        </ol>
      </div>

      <!-- The PESO of each municipality and the city, after the services -->
      <LandingMunicipalPesos />

      <!-- PESO's achievements after the Municipal PESOs, managed in Site Contents → Achievements; hidden while there are none -->
      <section v-if="isAchievementsLoading || achievementItems.length" class="flex flex-col gap-10" aria-labelledby="peso-achievements-title">
        <div class="flex flex-col gap-3 lg:items-center lg:text-center">
          <h2
            id="peso-achievements-title"
            class="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-[0.15em] text-foreground uppercase sm:text-3xl lg:tracking-[0.2em]"
          >
            {{ achievementsTitle }}
          </h2>
          <p class="max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{{ achievementsDescription }}</p>
        </div>

        <div v-if="!achievementItems.length" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true">
          <Skeleton v-for="i in 8" :key="i" class="w-full rounded-[10px]" :class="i % 3 === 0 ? 'h-56' : 'h-40'" />
        </div>
        <Masonry
          v-else
          :items="achievementItems"
          ease="power3.out"
          :duration="0.6"
          :stagger="0.05"
          animate-from="bottom"
          :scale-on-hover="true"
          :hover-scale="0.95"
          :blur-to-focus="true"
          :color-shift-on-hover="false"
        />
      </section>

      <!-- Latest News & Updates under the achievements; each card opens its article page -->
      <LandingNews />
    </div>
  </section>
</template>
