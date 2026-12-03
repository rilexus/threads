import { isSearchFilter, isTimeRange, type SearchFilter, type TimeRange } from './search'

/** Longest search name and search query the app accepts, in characters. */
export const MAX_SEARCH_NAME_LENGTH = 200
export const MAX_QUERY_LENGTH = 1_000
/** Longest preference description the app accepts, in characters. */
export const MAX_PREFERENCE_LENGTH = 2_000

/** A search's settings: what it looks for on Threads and which posts it keeps. */
export interface SearchSettings {
  query: string
  filter: SearchFilter
  /** How far back the search's posts go. */
  period: TimeRange
  /**
   * The person's description of the posts they want to see. The
   * classification agent compares each post against it. Empty means no
   * preference.
   */
  preference: string
}

/** A saved search, as the database stores it. */
export interface SearchRecord {
  id: string
  name: string
  filters: SearchSettings
}

export function isSearchSettings(value: unknown): value is SearchSettings {
  if (typeof value !== 'object' || value === null) return false
  const { query, filter, period, preference } = value as Record<string, unknown>
  return (
    typeof query === 'string' &&
    query.length <= MAX_QUERY_LENGTH &&
    isSearchFilter(filter) &&
    isTimeRange(period) &&
    typeof preference === 'string' &&
    preference.length <= MAX_PREFERENCE_LENGTH
  )
}
