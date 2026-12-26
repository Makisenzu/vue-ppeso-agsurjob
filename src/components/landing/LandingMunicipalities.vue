<script setup lang="ts">
import InfiniteSpiral from '@/components/InfiniteSpiral.vue'
import { useLandingMunicipalities } from '@/composables/landing/useLandingMunicipalities'

const {
  titleLead,
  titleAccent,
  description,
  municipalities,
  spiralItems,
  spiral,
  isPhone,
  logoItems,
  isMunicipalityLogosLoaded,
  spiralSpeed,
} = useLandingMunicipalities()
</script>

<template>
  <section id="municipalities" aria-labelledby="municipalities-title" class="scroll-mt-16 bg-background">
    <div class="grid w-full items-center gap-10 px-4 pb-16 sm:px-6 sm:pb-20 lg:grid-cols-2 lg:gap-16 lg:px-8 xl:px-12 2xl:px-16 lg:pb-24">
      <div class="flex flex-col gap-6">
        <!-- Same two-line title as the about section, its second line in Times New Roman (DESIGN.md exception) -->
        <h2 id="municipalities-title" class="text-4xl leading-tight font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl 2xl:text-7xl">
          {{ titleLead }}
          <span class="block font-['Times_New_Roman',Times,serif] font-normal tracking-normal text-primary">
            {{ titleAccent }}
          </span>
        </h2>

        <p class="text-base text-pretty text-muted-foreground sm:text-lg 2xl:text-xl">{{ description }}</p>

        <!-- The names as text too: the spiral only shows a few logos at a time -->
        <ul class="grid grid-cols-2 gap-x-6 gap-y-2 border-l-2 border-border pl-6 text-sm sm:grid-cols-3 sm:text-base 2xl:gap-y-4 2xl:text-lg">
          <li v-for="municipality in municipalities" :key="municipality.key" class="text-foreground">
            {{ municipality.name }}
            <span v-if="municipality.isCity" class="text-xs font-medium text-primary uppercase">City</span>
          </li>
        </ul>
      </div>

      <!-- Phones: a row of round logos swiped sideways, edge to edge past the 1rem gutter. Plain scrolling, and
           each logo loads by itself as it comes near. Hidden from screen readers, as the list above carries the names -->
      <ul
        v-if="isPhone"
        class="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-6 overflow-x-auto px-4 pb-2"
        aria-hidden="true"
        tabindex="-1"
      >
        <li v-for="logo in logoItems" :key="logo.key" class="flex w-36 shrink-0 snap-start flex-col items-center gap-3">
          <span class="block size-36 overflow-hidden rounded-full bg-muted">
            <img
              v-if="isMunicipalityLogosLoaded"
              :src="logo.src"
              alt=""
              width="144"
              height="144"
              loading="lazy"
              decoding="async"
              :draggable="false"
              class="size-full object-contain"
            />
          </span>
          <span class="text-center text-sm font-bold text-foreground">{{ logo.label }}</span>
        </li>
      </ul>

      <!-- Circular cards with the whole logo showing (contain); the list above carries the names -->
      <InfiniteSpiral
        v-else
        :items="spiralItems"
        :card-width="spiral.cardSize"
        :card-height="spiral.cardSize"
        :card-radius="spiral.cardSize / 2"
        image-fit="contain"
        :radius="spiral.radius"
        :vertical-spacing="spiral.verticalSpacing"
        :cards-per-turn="7"
        :speed="spiralSpeed"
        class-name="h-96! lg:h-[34rem]! 2xl:h-[44rem]!"
        aria-hidden="true"
      />
    </div>
  </section>
</template>
