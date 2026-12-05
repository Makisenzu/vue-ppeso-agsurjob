import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useNewsStore } from '@/stores/common/newsStore'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'
import { toNewsArticleBlocks, toNewsCardView } from '@/helpers/common/newsHelper'

/**
 * A News & Updates article (/news/:slug): cover, body with its photos in pairs, the
 * latest posts in a side column and the latest other posts under it. The post comes from the route,
 * so the page works from a shared link.
 */
export function useLandingNewsArticle() {
  const route = useRoute()
  const store = useNewsStore()
  const { article, relatedPosts, isArticleLoading, isArticleMissing, sidebarPosts, isSidebarLoading } =
    storeToRefs(store)

  const slug = computed(() => String(route.params.slug ?? ''))
  watch(
    slug,
    (value) => {
      if (value) void store.loadArticle(value)
    },
    { immediate: true },
  )
  onMounted(() => {
    void store.loadSidebar()
  })

  const blocks = computed(() => (article.value ? toNewsArticleBlocks(article.value.body, article.value.photos) : []))
  const dateLabel = computed(() => formatDisplayDateInWords(article.value?.published_at))

  // "Recent Stories" side panel; the article being read is marked as the current one
  const latestCards = computed(() =>
    sidebarPosts.value.map((post) => ({
      ...toNewsCardView(post),
      isCurrent: post.slug === slug.value,
    })),
  )

  return {
    article,
    isLoading: isArticleLoading,
    isMissing: isArticleMissing,
    blocks,
    dateLabel,
    latestCards,
    // The newest post leads the side panel with its photo; the rest are a list
    latestFeatured: computed(() => latestCards.value[0] ?? null),
    latestRest: computed(() => latestCards.value.slice(1)),
    isLatestLoading: isSidebarLoading,
    relatedCards: computed(() => relatedPosts.value.map(toNewsCardView)),
    office: 'Provincial PESO',
    allNewsTo: { name: 'news' },
  }
}
