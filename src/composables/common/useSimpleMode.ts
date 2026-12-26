// Chromium only; other browsers leave both undefined
type DeviceHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }

function isWeakDevice(): boolean {
  const { deviceMemory, hardwareConcurrency, connection } = navigator as DeviceHints
  if (connection?.saveData) return true
  // Safari and Firefox don't report memory, and Safari can report fewer cores than there are, so only a very
  // low core count counts there
  if (deviceMemory === undefined) return hardwareConcurrency <= 2
  return deviceMemory <= 4 || hardwareConcurrency <= 4
}

let simpleMode: boolean | undefined

/**
 * True on devices that struggle with heavy animation (4 GB of memory or less, or 4 CPU threads or fewer) and
 * for visitors with data saver on. Decorative motion is turned off for them; content stays the same.
 * Checked once per visit, since the hardware doesn't change.
 */
export function useSimpleMode(): boolean {
  simpleMode ??= isWeakDevice()
  return simpleMode
}
