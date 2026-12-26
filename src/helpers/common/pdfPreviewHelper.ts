import { loadPdfJs } from '@/helpers/common/imageOptimizer'

/** Sharp enough to read on a wide screen without huge images */
const PREVIEW_SCALE = 1.75

/** Every page of a PDF as an image (data URL), to show a generated form on screen, phones included */
export async function renderPdfPages(pdf: Blob): Promise<string[]> {
  const [pdfjsLib, data] = await Promise.all([loadPdfJs(), pdf.arrayBuffer()])
  const task = pdfjsLib.getDocument({ data })
  try {
    const doc = await task.promise
    const pages: string[] = []
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number)
      const viewport = page.getViewport({ scale: PREVIEW_SCALE })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await page.render({ canvas, viewport }).promise
      pages.push(canvas.toDataURL('image/png'))
    }
    return pages
  } finally {
    await task.destroy()
  }
}
