import { SEARCH_STOPPED, type SearchFilter, type SearchResult } from '../shared/search'
import Browser from './lib/browser.js'
import type Page from './lib/page.js'

export const THREADS_URL = 'https://www.threads.com'

// Search results are elements whose `data-pagelet` starts with this.
const RESULT_SELECTOR = '[data-pagelet^="threads_search_results_"]'
// How often to check the page for results, in milliseconds.
const POLL_INTERVAL = 200
// Results load in batches. The list counts as loaded once its size stays the
// same for SETTLE_TIME, or after SETTLE_TIMEOUT at most.
const SETTLE_TIME = 1_000
const SETTLE_TIMEOUT = 5_000

// One connection to Chrome, shared by every request. Chrome asks you to approve
// each new connection, so reusing it avoids a prompt on every click. Requests
// that arrive while it connects wait for the same attempt.
let connecting: Promise<Browser> | undefined

function getBrowser(): Promise<Browser> {
  connecting ??= connect().catch((error) => {
    connecting = undefined
    throw error
  })
  return connecting
}

async function connect(): Promise<Browser> {
  const browser = new Browser({ browser: 'chrome' })
  await browser.connect()
  // Chrome closed or dropped the connection, so connect again next time.
  browser.connection?.once('disconnected', () => {
    connecting = undefined
  })
  return browser
}

// Searches in progress, by search ID, so `stopSearch` can cancel them.
const searches = new Map<string, AbortController>()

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
 * Waits for the first result, then for the list to stop growing. There's no
 * time limit for the first result: it waits until results appear, the search
 * is stopped, or the tab is closed.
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
        throw new Error('The search tab was closed before its results loaded.', { cause: error })
      }
    }
    await sleep(POLL_INTERVAL, signal)
  }

  const deadline = Date.now() + SETTLE_TIMEOUT
  let count = await countResults(page)
  let stableSince = Date.now()
  while (Date.now() - stableSince < SETTLE_TIME && Date.now() < deadline) {
    await sleep(POLL_INTERVAL, signal)
    const next = await countResults(page)
    if (next !== count) {
      count = next
      stableSince = Date.now()
    }
  }
}

/** Reads every result on the page, skipping results nested in another result. */
function readResults(page: Page): Promise<SearchResult[]> {
  return evaluate(
    page,
    `(() => {
      const selector = ${JSON.stringify(RESULT_SELECTOR)};
      return [...document.querySelectorAll(selector)]
        .filter((element) => !element.parentElement?.closest(selector))
        .map((element) => {
          const post = element.querySelector('a[href*="/post/"]');
          return {
            id: element.dataset.pagelet,
            text: element.innerText.trim(),
            url: post ? post.href : null,
          };
        });
    })()`
  )
}

// The page is untrusted, so keep only links to posts on Threads.
function isThreadsUrl(url: string | null): url is string {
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
 * Opens a Threads search in a new tab of the Chrome window you have open, waits
 * for its results to load, and returns them. The tab stays open.
 *
 * `searchId` names the search for `stopSearch`. Starting a search with the ID
 * of one in progress stops the earlier one.
 *
 * @throws SEARCH_STOPPED when the search is stopped before it finishes.
 */
export async function searchThreadsInChrome(
  searchId: string,
  query: string,
  filter: SearchFilter
): Promise<SearchResult[]> {
  const url = new URL('/search', THREADS_URL)
  url.searchParams.set('q', query)
  url.searchParams.set('filter', filter)

  searches.get(searchId)?.abort()
  const controller = new AbortController()
  searches.set(searchId, controller)
  const { signal } = controller

  try {
    const page = await abortable(openInChrome(url.href), signal)
    await waitForResults(page, signal)
    const results = await abortable(readResults(page), signal)
    return results.map((result) => ({
      id: String(result.id),
      text: String(result.text),
      url: isThreadsUrl(result.url) ? result.url : null
    }))
  } finally {
    if (searches.get(searchId) === controller) searches.delete(searchId)
  }
}

/** Stops the search with this ID, if one is in progress. */
export function stopSearch(searchId: string): void {
  searches.get(searchId)?.abort()
}

/** Disconnects from Chrome. Chrome and its tabs stay open. */
export async function disconnectChrome(): Promise<void> {
  const pending = connecting
  connecting = undefined
  const browser = await pending?.catch(() => undefined)
  await browser?.close()
}
