import { h } from 'vue'
import { Eye, Pencil, Trash2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import type { SwipeAction } from '@/components/SwipeRow.vue'

export interface RowActionHandlers {
  onView?: () => void
  viewLabel?: string
  /** Left out when the signed-in user may not edit / delete the row */
  onEdit?: () => void
  onDelete?: () => void
  /** Where the buttons sit in the cell; centered like every table column (CLAUDE.md) */
  align?: 'end' | 'center'
}

/**
 * Renders the inline View / Edit / Delete icon buttons shared by the
 * job fair, participant and vacancy data tables.
 */
export function renderRowActions({ onView, viewLabel = 'View', onEdit, onDelete, align = 'center' }: RowActionHandlers) {
  const iconButton = (label: string, icon: typeof Eye, onClick: () => void, extraClass = '') =>
    h(
      Button,
      { variant: 'ghost', size: 'icon', class: `size-8 ${extraClass}`, title: label, 'aria-label': label, onClick },
      () => h(icon, { class: 'size-4' })
    )

  return h('div', { class: ['flex items-center gap-1', align === 'center' ? 'justify-center' : 'justify-end'].join(' ') }, [
    onView ? iconButton(viewLabel, Eye, onView) : null,
    onEdit ? iconButton('Edit', Pencil, onEdit) : null,
    onDelete ? iconButton('Delete', Trash2, onDelete, 'text-destructive hover:bg-destructive/10 hover:text-destructive') : null,
  ])
}

/**
 * The same handlers as swipe actions for the mobile card view (DESIGN.md 13.2). Delete first (primary
 * edge); none collapses the card, since delete is confirmed by an AlertDialog and the rest aren't destructive.
 */
export function toSwipeActions({ onView, viewLabel = 'View', onEdit, onDelete }: RowActionHandlers): SwipeAction[] {
  const actions: SwipeAction[] = []
  if (onDelete) actions.push({ id: 'delete', label: 'Delete', icon: Trash2, dismiss: false, onSelect: onDelete })
  if (onView) actions.push({ id: 'view', label: viewLabel.split(' ')[0], icon: Eye, dismiss: false, onSelect: onView })
  if (onEdit) actions.push({ id: 'edit', label: 'Edit', icon: Pencil, dismiss: false, onSelect: onEdit })
  return actions
}
