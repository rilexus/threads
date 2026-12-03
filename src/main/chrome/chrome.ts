import {
  SEARCH_STOPPED,
  type CrawlSummary,
  isWithinTimeRange,
  type SearchFilter,
  type SearchResult,
  type TimeRange
} from '../../shared/search'
import { chromeProfileDir, launchChrome } from '../chrome-launcher'
import { classifyPosts } from '../classify'
import { filterUnsavedPosts, savePosts } from '../db'
import { t } from '../language'
import Browser from '../lib/browser.js'
import type Page from '../lib/page.js'
import { pauseAfterScroll, scrollLikeAPerson } from '../scroll'

export const THREADS_URL = 'https://www.threads.com'

// Search results are elements whose `data-pagelet` starts with this.
const RESULT_SELECTOR = '[data-pagelet^="threads_search_results_"]'
// How often to check the page for the first results, in milliseconds.
const POLL_INTERVAL = 200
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

/** Runs `expression` in the tab and returns its JSON-serializable result. */
async function evaluate<T>(page: Page, expression: string): Promise<T> {
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', {
    expression,
    returnByValue: true
  })
  if (exceptionDetails) {
    throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  }
  return result.value as T
}

function countResults(page: Page): Promise<number> {
  return evaluate(page, `document.querySelectorAll(${JSON.stringify(RESULT_SELECTOR)}).length`)
}

/** Waits for `ms` milliseconds, or rejects with SEARCH_STOPPED once `signal` aborts. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return abortable(new Promise((resolve) => setTimeout(resolve, ms)), signal)
}

/** Whether the tab still exists in the browser. */
async function isTabOpen(page: Page): Promise<boolean> {
  try {
    await page.connection.send('Target.getTargetInfo', { targetId: page.targetId })
    return true
  } catch {
    return false
  }
}

/**
 * Waits for the first result. There's no time limit: it waits until results
 * appear, the search is stopped, or the tab is closed.
 */
async function waitForResults(page: Page, signal: AbortSignal): Promise<void> {
  while (true) {
    if (signal.aborted) throw new Error(SEARCH_STOPPED)
    try {
      if ((await countResults(page)) > 0) break
    } catch (error) {
      // Checking can fail while the page changes. Keep trying while the tab
      // exists.
      if (!(await isTabOpen(page))) {
        throw new Error(t().errors.tabClosedBeforeResults, { cause: error })
      }
    }
    await sleep(POLL_INTERVAL, signal)
  }
}

/** Reads every result on the page, skipping results nested in another result. */
function readResults(page: Page): Promise<SearchResult[]> {
  return evaluate<{ text: unknown; url: string | null; publishedAt: unknown }[]>(
    page,
    `(() => {
      const selector = ${JSON.stringify(RESULT_SELECTOR)};
      return [...document.querySelectorAll(selector)]
        .filter((element) => !element.parentElement?.closest(selector))
        .map((element) => {
          const post = element.querySelector('a[href*="/post/"]');
          const time = element.querySelector('time[datetime]');
          return {
            text: element.innerText.trim(),
            url: post ? post.href : null,
            publishedAt: time ? time.getAttribute('datetime') : null,
          };
        });
    })()`
  ).then((results) =>
    results.map(({ text, url, publishedAt }) => {
      // The page is untrusted, so check what it returned.
      const safeUrl = isSearchesUrl(url) ? url : null
      const safeText = String(text ?? '')
      return {
        id: safeUrl ?? `text:${safeText}`,
        text: safeText,
        url: safeUrl,
        publishedAt: toIsoDate(publishedAt)
      }
    })
  )
}

/** The date as an ISO 8601 string, or null when it isn't a valid date. */
function toIsoDate(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}

// The page is untrusted, so keep only links to posts on Threads.
function isSearchesUrl(url: string | null): url is string {
  if (!url) return false
  try {
    return new URL(url).origin === THREADS_URL
  } catch {
    return false
  }
}

/** Opens Threads in a new tab of the Chrome window you have open. */
export async function openThreadsInChrome(): Promise<void> {
  await openInChrome(THREADS_URL)
}

/**
 * Crawls a Threads search in a new tab of the Chrome window you have open.
 *
 * Once the first results load, it keeps reading the posts on the page, saves
 * the ones published within `period` that are new to the search, passes those to `onPosts`, and scrolls for more,
 * with pauses in between. It doesn't stop on its own: call `stopSearch` with
 * the same `searchId`. Starting a crawl for a search whose crawl is running
 * stops the earlier one. The tab stays open.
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
  const url = new URL('/search', THREADS_URL)
  url.searchParams.set('q', query)
  url.searchParams.set('filter', filter)

  crawls.get(searchId)?.abort()
  const controller = new AbortController()
  crawls.set(searchId, controller)
  const { signal } = controller

  // Posts read during this crawl, by ID, so each is checked once.
  const seen = new Set<string>()
  let found = 0
  let saved = 0

  try {
    const page = await abortable(openInChrome(url.href), signal)
    await waitForResults(page, signal)

    while (true) {
      try {
        const results = await abortable(readResults(page), signal)
        const fresh = results.filter((post) => !seen.has(post.id))
        for (const post of fresh) seen.add(post.id)
        // Only posts published within the search's time range count.
        const recent = fresh.filter((post) => isWithinTimeRange(post.publishedAt, period))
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
        }

        await abortable(scrollLikeAPerson(page), signal)
        await sleep(pauseAfterScroll(), signal)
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
