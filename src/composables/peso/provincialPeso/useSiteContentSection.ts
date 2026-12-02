import { inject, provide, type InjectionKey } from 'vue'
import { useLocalStorage } from '@vueuse/core'

/** Set by the Site Contents page: its sections open in a sheet, which already shows the section's title */
const SITE_CONTENT_EMBEDDED: InjectionKey<boolean> = Symbol('site-content-embedded')

export function provideSiteContentEmbedded() {
  provide(SITE_CONTENT_EMBEDDED, true)
}

/**
 * Open / closed state of one collapsible Site Contents section. Remembered per browser, so a section
 * PESO has hidden stays hidden on their next visit; open by default. Embedded (in the Site Contents
 * sheet), a section renders without its collapsible heading.
 */
export function useSiteContentSection(sectionId: string) {
  const isOpen = useLocalStorage(`site-contents:section:${sectionId}`, true)
  const isEmbedded = inject(SITE_CONTENT_EMBEDDED, false)
  return { isOpen, isEmbedded }
}
