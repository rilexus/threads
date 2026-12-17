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

/** How far back a search's posts go. */
export const TimeRange = {
  Day: '1d',
  ThreeDays: '3d',
  Week: '7d',
  Month: '1m',
  /** Every post, whenever it was published. */
  All: 'all'
} as const

export type TimeRange = (typeof TimeRange)[keyof typeof TimeRange]

export const timeRanges: readonly TimeRange[] = Object.values(TimeRange)

export function isTimeRange(value: unknown): value is TimeRange {
  return timeRanges.includes(value as TimeRange)
}

/**
 * The earliest publish time within `range`, counted back from `now`, or null
 * when the range has no start.
 */
export function timeRangeStart(range: TimeRange, now: Date = new Date()): Date | null {
  if (range === TimeRange.All) return null
  const start = new Date(now)
  if (range === TimeRange.Month) {
    // The same day of the previous month, or its last day when it's shorter:
    // a month before March 31 is February 28 or 29, not March 3.
    const day = start.getDate()
    start.setDate(1)
    start.setMonth(start.getMonth() - 1)
    const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
    start.setDate(Math.min(day, lastDay))
  } else {
    const days = range === TimeRange.Day ? 1 : range === TimeRange.ThreeDays ? 3 : 7
    start.setDate(start.getDate() - days)
  }
  return start
}

/**
 * Whether a post was published within `range`. Every post is within
 * `TimeRange.All`. Posts without a publish date, such as profiles, count as
 * within any range, since their age is unknown.
 */
export function isWithinTimeRange(
  publishedAt: string | null,
  range: TimeRange,
  now: Date = new Date()
): boolean {
  const start = timeRangeStart(range, now)
  if (!start || !publishedAt) return true
  return new Date(publishedAt).getTime() >= start.getTime()
}

/** What the classification agent decided about a post. */
export interface PostMatch {
  /** Whether the post fits the preference. */
  matches: boolean
  /** The preference the post was compared against, trimmed. */
  preference: string
  /** The agent's one-sentence explanation. */
  reason: string
}

/** One result from a Threads search page. */
export interface SearchResult {
  /** Identifies the post within a search: its link, or its text when it has no link. */
  id: string
  /** The result's visible text. */
  text: string
  /** The address of the post it shows, or null when it has no post link. */
  url: string | null
  /** When the post was published, as an ISO 8601 string, or null when the page doesn't say. */
  publishedAt: string | null
  /** How many likes the post had when it was found, or null when the page didn't say. */
  likeCount: number | null
  /** How many replies the post had when it was found, or null when the page didn't say. */
  replyCount: number | null
  /**
   * The classification of a saved post, or null when it wasn't classified:
   * its search had no preference, or the agent failed. Posts read from the
   * page don't have it yet.
   */
  match?: PostMatch | null
}

/** The error message of a search that was stopped before it finished. */
export const SEARCH_STOPPED = 'The search was stopped.'

/** Posts a running crawl found and saved that its search didn't have yet. */
export interface PostsFound {
  /** The search whose crawl found them. */
  searchId: string
  posts: SearchResult[]
}

/** What a crawl did, once it's stopped. */
export interface CrawlSummary {
  /** Posts found during the crawl that were published within its time range. */
  found: number
  /**
   * Posts that were new to the search, fit its preference, and were saved to
   * the database.
   */
  saved: number
}
