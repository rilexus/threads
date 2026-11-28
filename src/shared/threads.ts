import { isSearchFilter, isTimeRange, type SearchFilter, type TimeRange } from './search'

/** Longest thread name and search query the app accepts, in characters. */
export const MAX_THREAD_NAME_LENGTH = 200
export const MAX_QUERY_LENGTH = 1_000

/** A thread's search settings. */
export interface ThreadFilters {
  query: string
  filter: SearchFilter
  /** How far back the thread's posts go. */
  period: TimeRange
}

/** A thread as the database stores it. */
export interface ThreadRecord {
  id: string
  name: string
  filters: ThreadFilters
}

export function isThreadFilters(value: unknown): value is ThreadFilters {
  if (typeof value !== 'object' || value === null) return false
  const { query, filter, period } = value as Record<string, unknown>
  return (
    typeof query === 'string' &&
    query.length <= MAX_QUERY_LENGTH &&
    isSearchFilter(filter) &&
    isTimeRange(period)
  )
}
