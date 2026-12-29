/** One page of a list from a page RPC (migration 207) */
export interface ListPage<T> {
  rows: T[]
  /** How many match the filters */
  total: number
  /** How many there are without filters */
  all: number
}
