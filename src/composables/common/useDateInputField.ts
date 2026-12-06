import { computed, ref, watch } from 'vue'
import { format, isValid, parse } from 'date-fns'
import { parseDate, type DateValue } from '@internationalized/date'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import { toIsoDay } from '@/helpers/common/dateRuleHelper'

type DateInputFieldProps = { modelValue?: string | null; min?: string; max?: string }
type DateInputFieldEmit = (e: 'update:modelValue', value: string) => void

const toCalendarDate = (value?: string | null) => {
  const day = toIsoDay(value)
  return day ? parseDate(day) : undefined
}

/** "12252026" → "12/25/2026", as the digits are typed */
export function maskDisplayDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

/** "12/25/2026" → "2026-12-25"; null when it is not a whole, real date */
export function parseDisplayDate(text: string): string | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return null
  const date = parse(text, 'MM/dd/yyyy', new Date())
  if (!isValid(date)) return null
  return format(date, 'yyyy-MM-dd')
}

/**
 * State for DateInputField: a date typed MM/DD/YYYY (DESIGN.md §3.1), or picked on the calendar. The model stays
 * an ISO day (yyyy-MM-dd); an unfinished or impossible date sets it to '' so the form's own check reports it.
 */
export function useDateInputField(props: DateInputFieldProps, emit: DateInputFieldEmit) {
  const text = ref(formatDisplayDate(props.modelValue))

  // A value set from outside (form opened, calendar pick) shows in the box
  watch(
    () => props.modelValue,
    (value) => {
      if ((parseDisplayDate(text.value) ?? '') !== toIsoDay(value)) text.value = formatDisplayDate(value)
    },
  )

  const isOutOfRange = (iso: string) => (!!props.min && iso < props.min) || (!!props.max && iso > props.max)

  function onInput(raw: string) {
    text.value = maskDisplayDate(raw)
    const iso = parseDisplayDate(text.value)
    emit('update:modelValue', iso && !isOutOfRange(iso) ? iso : '')
  }

  /** Typed a whole date that isn't real or is outside min / max */
  const isInvalid = computed(() => {
    if (text.value.length < 10) return false
    const iso = parseDisplayDate(text.value)
    return !iso || isOutOfRange(iso)
  })

  const calendarValue = computed(() => toCalendarDate(props.modelValue))
  const minValue = computed(() => toCalendarDate(props.min))
  const maxValue = computed(() => toCalendarDate(props.max))

  /** Calendar's DateValue → yyyy-MM-dd */
  function select(value: DateValue | undefined) {
    if (!value) return
    text.value = formatDisplayDate(value.toString())
    emit('update:modelValue', value.toString())
  }

  return { text, onInput, isInvalid, calendarValue, minValue, maxValue, select }
}
