import { provideSiteContentEmbedded } from '@/composables/peso/provincialPeso/useSiteContentSection'

/**
 * Publications page of the Administrative Support Unit (route provincial-peso-publications): the News & Updates posts,
 * moved out of Site Contents. The page header shows the title, so the posts panel renders without its
 * collapsible heading.
 */
export function usePublications() {
  provideSiteContentEmbedded()

  return {
    title: 'Publications',
    description: 'News & Updates about the office’s activities, shown on the What is PESO? page and the News pages.',
  }
}
