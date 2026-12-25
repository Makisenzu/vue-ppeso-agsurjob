<script setup lang="ts">
import { RouterView } from 'vue-router'
import { onMounted, onUnmounted } from 'vue'
import { useColorMode } from '@vueuse/core'
import { Sun, Moon } from '@lucide/vue'

const mode = useColorMode()
let previousMode: string

onMounted(() => {
  previousMode = mode.value
  mode.value = 'light'
  document.body.style.backgroundColor = '#0e0014'
})

onUnmounted(() => {
  mode.value = previousMode as 'light' | 'dark'
  document.body.style.backgroundColor = ''
})

function toggleTheme() {
  mode.value = mode.value === 'dark' ? 'light' : 'dark'
}


</script>

<template>
  <div class="relative min-h-dvh overflow-clip">
    <!-- overflow-clip (not hidden): doesn't become a scroll container, so sticky children stick to the viewport -->
    <!-- Auth Card (swapped via nested RouterView) -->
      <button 
        @click="toggleTheme" 
        class="absolute top-4 right-4 z-50 flex size-8 items-center justify-center rounded-md bg-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        title="Toggle color theme"
      >
        <component :is="mode === 'dark' ? Sun : Moon" class="size-4 shrink-0 text-white" />
      </button>
    <div class="relative z-10 flex min-h-dvh items-center justify-center px-3 pt-14 pb-6 sm:p-6">
      <RouterView v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </RouterView>
    </div>
  </div>
</template>