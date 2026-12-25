<script setup lang="ts">
import CircularGallery from '@/components/CircularGallery.vue'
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
  setGalleryStage,
  showGallery,
  galleryItems,
  galleryTextColor,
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

      <!-- Phones: swipeable carousel of round logos with their names, edge to edge past the 1rem gutter.
           Mounted only near the viewport (see the composable); hidden from screen readers, as the list
           above carries the names. -mt-14 pulls it up: the logos sit centered in a stage taller than them.
           Labels at 60px are scaled down by the gallery, so they stay sharp -->
      <div v-if="isPhone" :ref="setGalleryStage" class="-mx-4 -mt-14 h-96" aria-hidden="true">
        <CircularGallery
          v-if="showGallery"
          :items="galleryItems"
          :bend="0"
          :card-aspect="1"
          :border-radius="0.5"
          :card-gap="0.6"
          :text-color="galleryTextColor"
          font="bold 60px 'Nunito Sans Variable'"
          :scroll-ease="0.06"
        />
      </div>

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
        :speed="0.45"
        class-name="h-96! lg:h-[34rem]! 2xl:h-[44rem]!"
        aria-hidden="true"
      />
    </div>
  </section>
</template>
