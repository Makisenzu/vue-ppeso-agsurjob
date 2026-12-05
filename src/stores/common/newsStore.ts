import { defineStore } from 'pinia'
import { ref } from 'vue'
import { newsService } from '@/services/common/newsService'
import {
  NEWS_LATEST_COUNT,
  NEWS_RELATED_COUNT,
  NEWS_SIDEBAR_COUNT,
  type NewsPostItem,
} from '@/types/common/siteContent'

/** Most posts the /news page lists */
const NEWS_LIST_LIMIT = 60

/** Published News & Updates for the public pages (migration 136). No toasts: a section that fails stays hidden. */
export const useNewsStore = defineStore('news', () => {
  // ─── State ───
  // Cards on the What is PESO? page
  const latestPosts = ref<NewsPostItem[]>([])
  const isLatestLoading = ref(false)
  const isLatestLoaded = ref(false)
  // Every published post, for /news
  const allPosts = ref<NewsPostItem[]>([])
  const isAllLoading = ref(false)
  const isAllLoaded = ref(false)
  // The article being read and the other posts under it
  const article = ref<NewsPostItem | null>(null)
  const relatedPosts = ref<NewsPostItem[]>([])
  const isArticleLoading = ref(false)
  const isArticleMissing = ref(false)
  // Latest posts in the article's side column, loaded once for every article
  const sidebarPosts = ref<NewsPostItem[]>([])
  const isSidebarLoading = ref(false)
  const isSidebarLoaded = ref(false)

  // ─── Actions ───
  async function loadLatest() {
    if (isLatestLoaded.value || isLatestLoading.value) return
    isLatestLoading.value = true
    try {
      latestPosts.value = await newsService.fetchLatestPosts(NEWS_LATEST_COUNT)
    } catch (error) {
      console.error(error)
    } finally {
      isLatestLoaded.value = true
      isLatestLoading.value = false
    }
  }

  async function loadAll() {
    if (isAllLoaded.value || isAllLoading.value) return
    isAllLoading.value = true
    try {
      allPosts.value = await newsService.fetchLatestPosts(NEWS_LIST_LIMIT)
    } catch (error) {
      console.error(error)
    } finally {
      isAllLoaded.value = true
      isAllLoading.value = false
    }
  }

  async function loadArticle(slug: string) {
    if (article.value?.slug === slug) return
    isArticleLoading.value = true
    isArticleMissing.value = false
    article.value = null
    relatedPosts.value = []
    try {
      const post = await newsService.fetchPostBySlug(slug)
      article.value = post
      isArticleMissing.value = post === null
      if (post) relatedPosts.value = await newsService.fetchLatestPosts(NEWS_RELATED_COUNT, post.id)
    } catch (error) {
      console.error(error)
      isArticleMissing.value = article.value === null
    } finally {
      isArticleLoading.value = false
    }
  }

  async function loadSidebar() {
    if (isSidebarLoaded.value || isSidebarLoading.value) return
    isSidebarLoading.value = true
    try {
      sidebarPosts.value = await newsService.fetchLatestPosts(NEWS_SIDEBAR_COUNT)
    } catch (error) {
      console.error(error)
    } finally {
      isSidebarLoaded.value = true
      isSidebarLoading.value = false
    }
  }

  // Called after PESO edits the news, so the public pages reload it on their next visit
  function reset() {
    latestPosts.value = []
    isLatestLoaded.value = false
    allPosts.value = []
    isAllLoaded.value = false
    article.value = null
    relatedPosts.value = []
    sidebarPosts.value = []
    isSidebarLoaded.value = false
  }

  return {
    latestPosts,
    isLatestLoading,
    allPosts,
    isAllLoading,
    article,
    relatedPosts,
    isArticleLoading,
    isArticleMissing,
    sidebarPosts,
    isSidebarLoading,
    loadLatest,
    loadAll,
    loadArticle,
    loadSidebar,
    reset,
  }
})
