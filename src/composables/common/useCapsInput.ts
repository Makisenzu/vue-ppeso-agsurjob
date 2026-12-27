import type { CapsKind } from '@/helpers/common/textCaseHelper'
import { toSavedCase } from '@/helpers/common/textCaseHelper'

/**
 * Puts the text in the spelling that is saved once the person finishes typing (leaves the box or presses
 * Enter). Text that wasn't typed in is left alone, so opening an old record never respells it.
 */
export function useCapsInput(props: { kind?: CapsKind }, emit: (event: 'update:modelValue', value: string) => void) {
  let isTyped = false

  function onTyped() {
    isTyped = true
  }

  function commit(event: Event) {
    if (!isTyped) return
    isTyped = false
    const input = event.target as HTMLInputElement
    const saved = toSavedCase(input.value, props.kind)
    if (saved === input.value) return
    // The box too, with its input event: a form's change listener reads the box, and <Input> may still be
    // about to send the text as typed (autofill fires input and change together)
    input.value = saved
    input.dispatchEvent(new Event('input', { bubbles: true }))
    isTyped = false
    emit('update:modelValue', saved)
  }

  return { onTyped, commit }
}
