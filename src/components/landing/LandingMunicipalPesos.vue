<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton'
import LogoLoop from '@/components/LogoLoop.vue'
import { useLandingMunicipalPesos } from '@/composables/landing/useLandingMunicipalPesos'

const { title, description, loopLogos, officeFor, isLoading } = useLandingMunicipalPesos()
</script>

<template>
  <!-- The PESO of each LGU in the province, scrolling by in a loop, with the logos from Site Contents → Municipality logos -->
  <section class="flex flex-col gap-10" aria-labelledby="municipal-pesos-title">
    <div class="flex flex-col gap-3 lg:items-center lg:text-center">
      <!-- Same Times New Roman treatment as the other landing headings (DESIGN.md exception) -->
      <h2
        id="municipal-pesos-title"
        class="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-[0.15em] text-foreground uppercase sm:text-3xl lg:tracking-[0.2em]"
      >
        {{ title }}
      </h2>
      <p class="max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{{ description }}</p>
    </div>

    <!-- Same height as the loop, so the page doesn't jump when the logos arrive -->
    <div v-if="isLoading" class="flex gap-10 overflow-hidden py-2" aria-busy="true">
      <div v-for="i in 8" :key="i" class="flex w-32 shrink-0 flex-col items-center gap-3">
        <Skeleton class="size-20 rounded-full" />
        <Skeleton class="h-4 w-24" />
      </div>
    </div>

    <!-- Loaded once the logos are known, so the loop measures its items only once -->
    <LogoLoop
      v-else
      :logos="loopLogos"
      :speed="50"
      :logo-height="64"
      :gap="40"
      :pause-on-hover="true"
      :fade-out="true"
      aria-label="Municipal PESOs across Agusan del Sur"
      class="py-2"
    >
      <template #renderItem="{ item }">
        <div class="flex w-32 flex-col items-center gap-3 text-center sm:w-36">
          <!-- Logos keep their own shape inside a white circle, so dark and light logos both read in either mode -->
          <span
            class="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-2 ring-1 ring-border"
            :class="{ 'ring-2 ring-primary/50': officeFor(item)?.isCity }"
          >
            <img v-if="'src' in item" :src="item.src" :alt="item.alt" class="object-contain" />
          </span>
          <span class="text-sm leading-tight font-semibold text-pretty text-foreground">{{ item.title }}</span>
        </div>
      </template>
    </LogoLoop>
  </section>
</template>
