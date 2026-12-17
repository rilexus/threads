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
// The titles of a post's like and reply icons, which Threads puts in each
// icon's <title> element. A liked post's like icon says "Unlike". Threads
// writes them in its interface language, so the counts and liking only work
// when Threads shows English.
const LIKE_TITLE = 'Like'
const UNLIKE_TITLE = 'Unlike'
const REPLY_TITLE = 'Reply'

/**
 * Functions that run in the page, shared by the expressions that read and like
 * posts. A search result can also show a reply under its post, so they look
 * only at the result's first post.
 */
const PAGE_HELPERS = `
  const selector = ${JSON.stringify(RESULT_SELECTOR)};
  const postTime = 'a[href*="/post/"] time';

  /** Every result on the page, skipping results nested in another result. */
  function topResults() {
    return [...document.querySelectorAll(selector)]
      .filter((element) => !element.parentElement?.closest(selector));
  }

  /**
   * The element holding only the result's first post: the widest ancestor of
   * its time element that doesn't reach a second post. Null while it loads.
   */
  function firstPost(result) {
    const time = result.querySelector(postTime);
    if (!time) return null;
    let post = time;
    while (post !== result && post.parentElement.querySelectorAll(postTime).length === 1) {
      post = post.parentElement;
    }
    return post;
  }

  /** The button around the post's icon with one of these titles, or null. */
  function iconButton(post, titles) {
    const title = [...post.querySelectorAll('svg title')]
      .find((element) => titles.includes(element.textContent));
    return title?.closest('[role="button"]') ?? null;
  }

  /** The text of \`node\`, leaving out buttons inside it, such as Translate. */
  function textWithoutButtons(node) {
    let text = '';
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) text += child.textContent;
      else if (child.nodeName === 'BR') text += '\\n';
      else if (child.nodeType === Node.ELEMENT_NODE && !child.matches('[role="button"]')) {
        text += textWithoutButtons(child);
      }
    }
    return text;
  }

  /**
   * The post's text: its body, and "Replying to" for a reply. Leaves out the
   * author and time, which are links, and buttons with their counts.
   */
  function postText(post) {
    return [...post.querySelectorAll('span[dir="auto"]')]
      .filter((span) =>
        !span.parentElement.closest('span[dir="auto"]') &&
        !span.closest('a') &&
        !span.closest('[role="button"]') &&
        !span.querySelector('time'))
      .map((span) => textWithoutButtons(span).trim())
      .filter(Boolean)
      .join('\\n');
  }
`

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

interface RawResult {
  text: unknown
  url: unknown
  publishedAt: unknown
  likes: unknown
  replies: unknown
}

/**
 * Reads the first post of every result on the page. Results that are still
 * loading, with no post link and no text, are left out.
 */
function readResults(page: Page): Promise<SearchResult[]> {
  return evaluate<RawResult[]>(
    page,
    `(() => {
      ${PAGE_HELPERS}
      const countText = (post, titles) => iconButton(post, titles)?.innerText.trim() ?? null;
      return topResults().flatMap((result) => {
        const post = firstPost(result);
        if (!post) return [];
        const link = post.querySelector('a[href*="/post/"]');
        const time = post.querySelector('time[datetime]');
        return [{
          text: postText(post),
          url: link ? link.href : null,
          publishedAt: time ? time.getAttribute('datetime') : null,
          likes: countText(post, ${JSON.stringify([LIKE_TITLE, UNLIKE_TITLE])}),
          replies: countText(post, ${JSON.stringify([REPLY_TITLE])}),
        }];
      });
    })()`
  ).then((results) =>
    results.flatMap(({ text, url, publishedAt, likes, replies }) => {
      // The page is untrusted, so check what it returned.
      const safeUrl = typeof url === 'string' && isSearchesUrl(url) ? url : null
      const safeText = String(text ?? '')
      if (!safeUrl && !safeText) return []
      return [
        {
          id: safeUrl ?? `text:${safeText}`,
          text: safeText,
          url: safeUrl,
          publishedAt: toIsoDate(publishedAt),
          likeCount: parseCount(likes),
          replyCount: parseCount(replies)
        }
      ]
    })
  )
}

/**
 * A count as Threads shows it, such as "", "7", "1,234", "1.2K", or "3M", as a
 * number. Threads shows no number for zero. Null when there's no such button
 * or the text isn't a count.
 */
export function parseCount(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const text = value.trim().replace(/,/g, '')
  if (text === '') return 0
  const match = /^(\d+(?:\.\d+)?)([KMB]?)$/i.exec(text)
  if (!match) return null
  const scale = { '': 1, K: 1e3, M: 1e6, B: 1e9 }[match[2].toUpperCase() as '' | 'K' | 'M' | 'B']
  return Math.round(Number(match[1]) * scale)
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

/**
 * Likes the post that `url` links to, if it's on the page and not liked yet.
 * It scrolls the post's like button into view and clicks it with the mouse.
 *
 * @returns Whether it clicked the like button.
 */
async function likePost(page: Page, url: string, signal: AbortSignal): Promise<boolean> {
  const target = await evaluate<{ x: number; y: number } | null>(
    page,
    `(() => {
      ${PAGE_HELPERS}
      const url = ${JSON.stringify(url)};
      const post = topResults()
        .map(firstPost)
        .find((post) => post?.querySelector('a[href*="/post/"]')?.href === url);
      if (!post) return null;
      // A liked post's icon is titled "Unlike" instead, so it's skipped.
      const button = iconButton(post, ${JSON.stringify([LIKE_TITLE])});
      if (!button) return null;
      button.scrollIntoView({ block: 'center' });
      const rect = button.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`
  )
  if (!target) return false

  // Give the page a moment to settle after scrolling, then click like a person.
  await sleep(300 + Math.random() * 500, signal)
  const x = target.x + (Math.random() - 0.5) * 4
  const y = target.y + (Math.random() - 0.5) * 4
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await sleep(80 + Math.random() * 120, signal)
  await page.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    clickCount: 1
  })
  await sleep(40 + Math.random() * 80, signal)
  await page.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    clickCount: 1
  })
  return true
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
      if (await likePost(page, post.url, signal)) await sleep(500 + Math.random() * 1_000, signal)
    } catch (error) {
      if (signal.aborted) throw error
    }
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
          // Like the new posts that fit the preference. Posts the search
          // already had were liked when it first saved them.
          await likeMatchingPosts(page, added, signal)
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
