<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import { useColorMode } from '@vueuse/core'
import { Moon, Sun } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import agsurLogo from '@/assets/images/agsur-logo.png'
import agsurSeal from '@/assets/images/agsur.png'

// A registration link's own frame (migration 170): only the brand, no site navigation, so the form stays the focus
const mode = useColorMode()
const isDark = computed(() => mode.value === 'dark')
const year = new Date().getFullYear()

function toggleTheme() {
  mode.value = isDark.value ? 'light' : 'dark'
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-background font-sans text-foreground">
    <header class="sticky top-0 z-40 w-full border-b border-border bg-background">
      <div class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
        <!-- The wordmark has a light background, so dark mode shows the seal instead (as on the landing header) -->
        <img :src="agsurLogo" alt="AGSURJOBS" class="h-8 w-auto shrink-0 object-contain sm:h-9 dark:hidden" />
        <img :src="agsurSeal" alt="AGSURJOBS" class="hidden size-8 shrink-0 object-contain sm:size-9 dark:block" />
        <Button
          variant="ghost"
          size="icon"
          class="cursor-pointer"
          :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" class="size-4" />
          <Moon v-else class="size-4" />
        </Button>
      </div>
    </header>

    <div class="flex-1">
      <RouterView />
    </div>

    <footer class="border-t border-border">
      <div
        class="mx-auto flex max-w-6xl flex-col items-center gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6"
      >
        <span>© {{ year }} Provincial Government of Agusan del Sur</span>
        <RouterLink :to="{ name: 'privacy-notice' }" target="_blank" class="hover:text-foreground hover:underline">
          Privacy Notice
        </RouterLink>
      </div>
    </footer>
  </div>
</template>
