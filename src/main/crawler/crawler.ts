import {
  SEARCH_STOPPED,
  type CrawlSummary,
  type SearchFilter,
  type SearchResult,
  type TimeRange
} from '../../shared/search'
import { classifyPosts } from '../ai'
import { Browser, chromeProfileDir, launchChrome, type Page } from '../browser'
import { filterUnsavedPosts, savePosts } from '../db'
import { t } from '../settings'
import {
  isTabOpen,
  likeVisiblePost,
  readPosts,
  scrollPosts,
  searchUrl,
  THREADS_URL,
  waitForResults
} from '../threads'

// How long to wait before trying again after a crawl step fails.
const RETRY_DELAY = 1_000

// One connection to the app's Chrome, shared by every request. Requests that
// arrive while it connects, or while Chrome starts, wait for the same attempt.
let connecting: Promise<Browser> | undefined

function getBrowser(): Promise<Browser> {
  connecting ??= connect().catch((error) => {
    connecting = undefined
    throw error
  })
  return connecting
}

/**
 * Connects to the Chrome that runs with the app's profile, and starts that
 * Chrome first when it isn't running.
 */
async function connect(): Promise<Browser> {
  try {
    return await attach()
  } catch (error) {
    // Anything other than "not running" or "not reachable" is a real error.
    if (!isConnectError(error)) throw error
  }

  await launchChrome()
  try {
    return await attach()
  } catch (error) {
    throw localizeConnectError(error)
  }
}

async function attach(): Promise<Browser> {
  const browser = new Browser({ browser: 'chrome', userDataDir: chromeProfileDir() })
  await browser.connect()
  // Chrome closed or dropped the connection, so connect again next time,
  // starting Chrome again when it's gone.
  browser.connection?.once('disconnected', () => {
    connecting = undefined
  })
  return browser
}

/** The browser library's codes for "no browser to connect to". */
function isConnectError(error: unknown): boolean {
  const { code } = error as { code?: string }
  return code === 'BROWSER_NOT_DEBUGGABLE' || code === 'BROWSER_CONNECT_FAILED'
}

/** Replaces the browser library's connection errors with ones in the app's language. */
function localizeConnectError(error: unknown): unknown {
  if (!isConnectError(error)) return error
  const { port = '' } = error as { port?: string }
  return new Error(port ? t().errors.chromeConnectFailed(port) : t().errors.chromeLaunchFailed, {
    cause: error
  })
}

// Crawls in progress, by search ID, so `stopSearch` can cancel them.
const crawls = new Map<string, AbortController>()

/** Rejects with SEARCH_STOPPED as soon as `signal` aborts, or settles with `promise`. */
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new Error(SEARCH_STOPPED))
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error(SEARCH_STOPPED))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

async function openInChrome(url: string): Promise<Page> {
  const browser = await getBrowser()
  return browser.goto(url)
}

/** Waits for `ms` milliseconds, or rejects with SEARCH_STOPPED once `signal` aborts. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return abortable(new Promise((resolve) => setTimeout(resolve, ms)), signal)
}

/**
 * Likes each post the classifier said fits the search's preference. A post
 * that can't be liked, for example because it scrolled away, is skipped.
 */
async function likeMatchingPosts(
  page: Page,
  posts: SearchResult[],
  signal: AbortSignal
): Promise<void> {
  for (const post of posts) {
    if (post.match?.matches !== true || !post.url) continue
    try {
      const { status } = await likeVisiblePost(page, { url: post.url }, { signal })
      if (status === 'liked') await sleep(500 + Math.random() * 1_000, signal)
    } catch (error) {
      if (signal.aborted) throw error
    }
  }
}

// The assistant's own tab, or the request that's opening it.
let agentTab: Promise<Page> | undefined

/**
 * The tab the assistant works in. Opens Threads in a new tab the first time,
 * and again whenever that tab was closed or Chrome disconnected.
 */
export async function getAgentPage(): Promise<Page> {
  const current = agentTab
  if (current) {
    const page = await current.catch(() => undefined)
    if (page && (await isTabOpen(page))) return page
    // Another call may have replaced the tab while this one checked.
    if (agentTab !== current) return getAgentPage()
  }
  agentTab = openInChrome(THREADS_URL)
  agentTab.catch(() => {
    agentTab = undefined
  })
  return agentTab
}

/** Opens Threads in a new tab of the Chrome window you have open. */
export async function openThreadsInChrome(): Promise<void> {
  await openInChrome(THREADS_URL)
}

/**
 * Crawls a Threads search in a new tab of the Chrome window you have open.
 *
 * Once the first results load, it keeps reading the posts on the page, saves
 * the ones published within `period` that are new to the search, passes those
 * to `onPosts`, and scrolls for more, with pauses in between. It doesn't stop
 * on its own: call `stopSearch` with the same `searchId`. Starting a crawl for
 * a search whose crawl is running stops the earlier one. The tab stays open.
 *
 * @returns What the crawl found and saved, once it's stopped.
 * @throws If the tab can't open, or is closed during the crawl.
 */
export async function crawlThreadsInChrome(
  searchId: string,
  query: string,
  filter: SearchFilter,
  period: TimeRange,
  onPosts: (posts: SearchResult[]) => void
): Promise<CrawlSummary> {
  const url = searchUrl(query, filter)

  crawls.get(searchId)?.abort()
  const controller = new AbortController()
  crawls.set(searchId, controller)
  const { signal } = controller

  // Posts read during this crawl, by ID, so each is checked once.
  const seen = new Set<string>()
  let found = 0
  let saved = 0

  try {
    const page = await abortable(openInChrome(url), signal)
    // There's no time limit: a search without results shows none, so the
    // crawl waits until it's stopped or the tab is closed.
    await abortable(waitForResults(page, url, { signal }), signal)

    while (true) {
      try {
        // Only posts published within the search's time range count.
        const recent = (await readPosts(page, { period }, { signal })).filter(
          (post) => !seen.has(post.id)
        )
        for (const post of recent) seen.add(post.id)
        if (recent.length > 0) {
          found += recent.length
          // Classify only posts the search doesn't have, then save and send
          // the ones that fit its preference. Posts that don't fit are dropped.
          const unsaved = filterUnsavedPosts(searchId, recent)
          const classified = await classifyPosts(searchId, unsaved, signal)
          // Stopped mid-batch: save nothing, since some posts weren't
          // classified. The next crawl finds them again.
          signal.throwIfAborted()
          const kept = classified.filter((post) => post.match?.matches !== false)
          const added = savePosts(searchId, query, filter, kept)
          saved += added.length
          if (added.length > 0) onPosts(added)
          // Like the new posts that fit the preference. Posts the search
          // already had were liked when it first saved them.
          await likeMatchingPosts(page, added, signal)
        }

        await scrollPosts(page, {}, { signal })
      } catch (error) {
        if (signal.aborted) throw error
        // A step can fail while the page changes. Keep going while the tab
        // exists.
        if (!(await isTabOpen(page))) {
          throw new Error(t().errors.tabClosed, { cause: error })
        }
        await sleep(RETRY_DELAY, signal)
      }
    }
  } catch (error) {
    // Stopping is how a crawl ends, so report what it did.
    if (signal.aborted) return { found, saved }
    throw error
  } finally {
    if (crawls.get(searchId) === controller) crawls.delete(searchId)
  }
}

/** Stops the search's crawl, if one is running. */
export function stopSearch(searchId: string): void {
  crawls.get(searchId)?.abort()
}

/** Stops every crawl and disconnects from Chrome. Chrome and its tabs stay open. */
export async function disconnectChrome(): Promise<void> {
  for (const controller of crawls.values()) controller.abort()
  const pending = connecting
  connecting = undefined
  const browser = await pending?.catch(() => undefined)
  await browser?.close()
}
