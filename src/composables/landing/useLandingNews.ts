import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useNewsStore } from '@/stores/common/newsStore'
import { toNewsCardView } from '@/helpers/common/newsHelper'

const NEWS_TITLE = 'News & Updates'
const NEWS_DESCRIPTION = 'Activities, job fairs and announcements of the Provincial Public Employment Service Office.'

/** News & Updates section of the What is PESO? page: the latest posts as cards, hidden while there are none. */
export function useLandingLatestNews() {
  const store = useNewsStore()
  const { latestPosts, isLatestLoading } = storeToRefs(store)

  onMounted(() => {
    void store.loadLatest()
  })

  const cards = computed(() => latestPosts.value.map(toNewsCardView))

  return {
    title: NEWS_TITLE,
    description: NEWS_DESCRIPTION,
    cards,
    isLoading: isLatestLoading,
    isVisible: computed(() => isLatestLoading.value || cards.value.length > 0),
    allNewsTo: { name: 'news' },
  }
}

/** The /news page: the newest post as a hero, then every other published post, newest first. */
export function useLandingNewsList() {
  const store = useNewsStore()
  const { allPosts, isAllLoading } = storeToRefs(store)

  onMounted(() => {
    void store.loadAll()
  })

  const cards = computed(() => allPosts.value.map(toNewsCardView))

  return {
    title: NEWS_TITLE,
    cards,
    featured: computed(() => cards.value[0] ?? null),
    rest: computed(() => cards.value.slice(1)),
    isLoading: isAllLoading,
  }
}
