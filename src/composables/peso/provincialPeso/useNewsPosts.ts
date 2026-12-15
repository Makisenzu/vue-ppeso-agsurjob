import { computed, h, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState, RowSelectionState } from '@tanstack/vue-table'
import { getCoreRowModel, getFilteredRowModel, getPaginationRowModel, useVueTable } from '@tanstack/vue-table'
import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { useNewsManagerStore } from '@/stores/peso/provincialPeso/newsManagerStore'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import { getNewsPostState, getNewsPostStateBadgeClass, newsArticleRoute } from '@/helpers/common/newsHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { NewsPostItem } from '@/types/common/siteContent'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

/** "News & Updates" panel of Site Contents: every post, with add / edit pages and single or bulk delete. */
export function useNewsPosts() {
  const router = useRouter()
  const store = useNewsManagerStore()
  const { posts, isLoading, errorMessage, isDeleting, isBulkDeleting, postToDelete } = storeToRefs(store)
  const { fetchPosts, requestDelete, cancelDelete, deletePost, deletePosts } = store

  const openNewPost = () => router.push({ name: 'provincial-peso-news-post-new' })
  const openEditPost = (post: NewsPostItem) => router.push({ name: 'provincial-peso-news-post-edit', params: { postId: post.id } })
  // A published post opens as visitors see it, in a new tab so the editor stays put
  const viewPost = (post: NewsPostItem) => {
    window.open(router.resolve(newsArticleRoute(post.slug)).href, '_blank', 'noopener')
  }

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (post: NewsPostItem): RowActionHandlers => ({
    onView: getNewsPostState(post) === 'Published' ? () => viewPost(post) : undefined,
    viewLabel: 'View article',
    onEdit: () => void openEditPost(post),
    onDelete: () => requestDelete(post),
  })
  const getRowSwipeActions = (post: NewsPostItem) => toSwipeActions(getRowActionHandlers(post))

  /** Mobile card: title, then status and date */
  const getRowCard = (post: NewsPostItem): SwipeCard => ({
    title: post.title,
    subtitle: [getNewsPostState(post), formatDisplayDate(post.published_at)].filter(Boolean).join(' · '),
  })

  const centeredHeader = (label: string) => () => h('div', { class: 'text-center' }, label)
  const rowSelection = ref<RowSelectionState>({})
  const columnFilters = ref<ColumnFiltersState>([])

  const columns: ColumnDef<NewsPostItem>[] = [
    {
      id: 'select',
      enableSorting: false,
      enableHiding: false,
      header: ({ table }) =>
        h(Checkbox, {
          modelValue: table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate'),
          'onUpdate:modelValue': (value: boolean | 'indeterminate') => table.toggleAllPageRowsSelected(!!value),
          'aria-label': 'Select all rows',
        }),
      cell: ({ row }) =>
        h(Checkbox, {
          modelValue: row.getIsSelected(),
          'onUpdate:modelValue': (value: boolean | 'indeterminate') => row.toggleSelected(!!value),
          'aria-label': 'Select row',
        }),
    },
    {
      accessorKey: 'title',
      header: leftAligned('Title'),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[220px] max-w-md space-y-0.5' }, [
          h('div', { class: 'truncate font-medium' }, row.original.title),
          row.original.summary ? h('div', { class: 'line-clamp-1 text-xs text-muted-foreground' }, row.original.summary) : null,
        ]),
    },
    {
      id: 'state',
      header: centeredHeader('Status'),
      cell: ({ row }) => {
        const state = getNewsPostState(row.original)
        return h('div', { class: 'text-center' }, [
          h(Badge, { variant: 'outline', class: getNewsPostStateBadgeClass(state) }, () => state),
        ])
      },
    },
    {
      accessorKey: 'published_at',
      header: centeredHeader('Publish Date'),
      cell: ({ row }) =>
        h('div', { class: 'whitespace-nowrap text-center text-sm tabular-nums' }, formatDisplayDate(row.original.published_at) || '—'),
    },
    {
      id: 'actions',
      header: centeredHeader('Actions'),
      cell: ({ row }) => renderRowActions({ ...getRowActionHandlers(row.original), align: 'center' }),
    },
  ]

  const table = useVueTable({
    get data() {
      return posts.value
    },
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onRowSelectionChange: (updaterOrValue) => valueUpdater(updaterOrValue, rowSelection),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
    state: {
      get rowSelection() {
        return rowSelection.value
      },
      get columnFilters() {
        return columnFilters.value
      },
    },
  })

  const selectedIds = computed(() => table.getSelectedRowModel().rows.map((row) => row.original.id))
  const clearSelection = () => table.resetRowSelection()
  // Selection is cleared after a refetch and when the search changes (DESIGN.md 13.1)
  watch([posts, columnFilters], clearSelection)

  const isDeleteDialogOpen = computed({
    get: () => postToDelete.value !== null,
    set: (open: boolean) => {
      if (!open) cancelDelete()
    },
  })

  const isBulkDeleteOpen = ref(false)
  async function confirmBulkDelete() {
    if (await deletePosts([...selectedIds.value])) {
      isBulkDeleteOpen.value = false
      clearSelection()
    }
  }

  onMounted(() => {
    void fetchPosts()
  })

  return {
    table,
    posts,
    isLoading,
    errorMessage,
    isDeleting,
    isBulkDeleting,
    postToDelete,
    isDeleteDialogOpen,
    isBulkDeleteOpen,
    selectedIds,
    clearSelection,
    getRowCard,
    getRowSwipeActions,
    openNewPost,
    confirmDelete: deletePost,
    confirmBulkDelete,
  }
}
