<script setup lang="ts">
import LandingFooter from '@/components/landing/LandingFooter.vue'
import LandingHeader from '@/components/landing/LandingHeader.vue'
import LandingNewsArticle from '@/components/landing/LandingNewsArticle.vue'
</script>

<template>
  <div class="min-h-dvh bg-background font-sans text-foreground">
    <!-- Public News & Updates page, sharing the landing page's header and footer.
         Keep this comment inside the root: App.vue's out-in <transition> needs a single element root -->
    <LandingHeader />
    <main id="main">
      <LandingNewsArticle />
    </main>
    <LandingFooter />
  </div>
</template>
