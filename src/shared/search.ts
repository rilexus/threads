/** Which results a Threads search shows. Sent as the `filter` URL parameter. */
export const SearchFilter = {
  Top: 'top',
  Recent: 'recent',
  Profiles: 'profiles'
} as const

export type SearchFilter = (typeof SearchFilter)[keyof typeof SearchFilter]

export const searchFilters: readonly SearchFilter[] = Object.values(SearchFilter)

export function isSearchFilter(value: unknown): value is SearchFilter {
  return searchFilters.includes(value as SearchFilter)
}

/** One result from a Threads search page. */
export interface SearchResult {
  /** The result's `data-pagelet` value, unique on the page. */
  id: string
  /** The result's visible text. */
  text: string
  /** The address of the post it shows, or null when it has no post link. */
  url: string | null
}

/** The error message of a search that was stopped before it finished. */
export const SEARCH_STOPPED = 'The search was stopped.'
