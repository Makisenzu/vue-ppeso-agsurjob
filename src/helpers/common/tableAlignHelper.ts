import { h, type VNodeChild } from 'vue'

/**
 * Table columns are centered (CLAUDE.md "Table columns centered"); only the main name column stays
 * left. Wraps a column's header (a label or a header render function) so it sits on the left; give
 * the column's cell `text-left` as well.
 */
export function leftAligned<Context>(header: string | ((context: Context) => VNodeChild)) {
  return (context: Context) =>
    h('div', { class: 'text-left' }, [typeof header === 'string' ? header : header(context)])
}
