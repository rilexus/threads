/**
 * What the app knows about Threads' pages: where things are, how to read
 * posts, and how to find a post's buttons. Flows and the crawl build on it.
 */
import type { SearchFilter, SearchResult } from '../../shared/search'
import type { Page } from '../browser'
import { t } from '../settings'

export const THREADS_URL = 'https://www.threads.com'

// Search results are elements whose `data-pagelet` starts with this.
const RESULT_SELECTOR = '[data-pagelet^="threads_search_results_"]'
// How often to check the page while waiting, in milliseconds.
const POLL_INTERVAL = 200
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
   * The widest ancestor of \`time\` that doesn't reach a second post, up to
   * \`limit\`: the element holding only that post.
   */
  function postAround(time, limit) {
    let post = time;
    while (
      post !== limit &&
      post.parentElement &&
      post.parentElement !== document.body &&
      post.parentElement.querySelectorAll(postTime).length === 1
    ) {
      post = post.parentElement;
    }
    return post;
  }

  /** The element holding only the result's first post. Null while it loads. */
  function firstPost(result) {
    const time = result.querySelector(postTime);
    return time ? postAround(time, result) : null;
  }

  /**
   * The post that \`url\` links to: in the search results, or anywhere on the
   * page, such as on the post's own page. Null when it isn't on the page.
   */
  function postByUrl(url) {
    const result = topResults()
      .map(firstPost)
      .find((post) => post?.querySelector('a[href*="/post/"]')?.href === url);
    if (result) return result;
    const time = [...document.querySelectorAll(postTime)]
      .find((element) => element.closest('a')?.href === url);
    return time ? postAround(time, null) : null;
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

/** The address of a Threads search. */
export function searchUrl(query: string, filter: SearchFilter): string {
  const url = new URL('/search', THREADS_URL)
  url.searchParams.set('q', query)
  url.searchParams.set('filter', filter)
  return url.href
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

/**
 * Starts loading `url` in the tab. It doesn't wait for the page: wait for
 * what you need on it instead, such as with `waitForResults`.
 */
export async function navigate(page: Page, url: string): Promise<void> {
  const { errorText } = await page.send('Page.navigate', { url })
  if (errorText) throw new Error(`Couldn't open ${url}: ${errorText}`)
}

/** Whether the tab still exists in the browser. */
export async function isTabOpen(page: Page): Promise<boolean> {
  try {
    await page.connection.send('Target.getTargetInfo', { targetId: page.targetId })
    return true
  } catch {
    return false
  }
}

interface WaitOptions {
  /** How long to wait, in milliseconds. By default, it waits until `signal` aborts or the tab closes. */
  timeout?: number
  signal?: AbortSignal
}

/**
 * Checks `ready` every 200 ms until it returns true. A check that throws, for
 * example while the page navigates, counts as false while the tab exists.
 *
 * @throws `closedError` once the tab is closed, an error once `timeout`
 *   passes, or the signal's reason once `signal` aborts.
 */
async function poll(
  page: Page,
  ready: () => Promise<boolean>,
  what: string,
  closedError: () => Error,
  { timeout = Infinity, signal }: WaitOptions
): Promise<void> {
  const deadline = Date.now() + timeout
  while (true) {
    signal?.throwIfAborted()
    try {
      if (await ready()) return
    } catch (error) {
      if (!(await isTabOpen(page))) throw Object.assign(closedError(), { cause: error })
    }
    if (Date.now() >= deadline) {
      throw new Error(`Timed out after ${Math.round(timeout / 1000)} s waiting for ${what}.`)
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL))
  }
}

/**
 * Waits until the tab shows the search at `url` with at least one result.
 * Threads shows nothing for a search without results, so without a
 * `timeout`, it waits until `signal` aborts or the tab closes.
 */
export function waitForResults(page: Page, url: string, options: WaitOptions = {}): Promise<void> {
  const query = new URL(url).searchParams.get('q')
  return poll(
    page,
    () =>
      evaluate<boolean>(
        page,
        `location.pathname === '/search' &&
         new URLSearchParams(location.search).get('q') === ${JSON.stringify(query)} &&
         document.querySelector(${JSON.stringify(RESULT_SELECTOR)}) !== null`
      ),
    'search results',
    () => new Error(t().errors.tabClosedBeforeResults),
    options
  )
}

/** Waits until the post that `url` links to is on the page. */
export function waitForPost(page: Page, url: string, options: WaitOptions = {}): Promise<void> {
  return poll(
    page,
    () =>
      evaluate<boolean>(page, `(() => { ${PAGE_HELPERS} return postByUrl(${JSON.stringify(url)}) !== null })()`),
    'the post',
    () => new Error(t().errors.tabClosed),
    options
  )
}

interface RawResult {
  text: unknown
  url: unknown
  publishedAt: unknown
  likes: unknown
  replies: unknown
}

/**
 * Reads the first post of every search result on the page. Results that are
 * still loading, with no post link and no text, are left out.
 */
export async function readResults(page: Page): Promise<SearchResult[]> {
  const results = await evaluate<RawResult[]>(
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
  )
  return results.flatMap(({ text, url, publishedAt, likes, replies }) => {
    // The page is untrusted, so check what it returned.
    const safeUrl = typeof url === 'string' && isThreadsUrl(url) ? url : null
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
}

/** Where a post's like button stands. */
export type LikeButton =
  /** The post isn't on the page, or it has no like button Threads shows in English. */
  | { state: 'missing' }
  /** The post is liked already. */
  | { state: 'liked' }
  /** The post isn't liked yet. `button` is the like button's `objectId`, for `page.click()`. */
  | { state: 'unliked'; button: string }

/** Finds the like button of the post that `url` links to. */
export async function findLikeButton(page: Page, url: string): Promise<LikeButton> {
  // Not by value: an element comes back as an object ID that `page.click()` takes.
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', {
    expression: `(() => {
      ${PAGE_HELPERS}
      const post = postByUrl(${JSON.stringify(url)});
      if (!post) return 'missing';
      if (iconButton(post, ${JSON.stringify([UNLIKE_TITLE])})) return 'liked';
      return iconButton(post, ${JSON.stringify([LIKE_TITLE])}) ?? 'missing';
    })()`
  })
  if (exceptionDetails) {
    throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  }
  if (result.type === 'object' && result.objectId) {
    return { state: 'unliked', button: result.objectId }
  }
  return { state: result.value === 'liked' ? 'liked' : 'missing' }
}

/**
 * Runs `expression` in the tab and returns the element it evaluates to, as an
 * `objectId` for `page.click()` and `page.type()`, or null when it evaluates
 * to anything else.
 */
async function findElement(page: Page, expression: string): Promise<string | null> {
  // Not by value: an element comes back as an object ID.
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression })
  if (exceptionDetails) {
    throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  }
  return result.type === 'object' && result.subtype === 'node' && result.objectId ? result.objectId : null
}

/**
 * Finds the reply button of the post that `url` links to.
 *
 * @returns The button's `objectId`, or null when the post isn't on the page or
 *   has no reply button Threads shows in English.
 */
export function findReplyButton(page: Page, url: string): Promise<string | null> {
  return findElement(
    page,
    `(() => {
      ${PAGE_HELPERS}
      const post = postByUrl(${JSON.stringify(url)});
      return post ? iconButton(post, ${JSON.stringify([REPLY_TITLE])}) : null;
    })()`
  )
}

// Clicking Reply opens the post's own page, with a reply box under the post:
// a rich-text field whose placeholder says "Reply to <author>...". Matching
// the author keeps the flow from typing into another box, such as the one
// for a new thread. The placeholder is in English, like the icon titles.
const REPLY_PLACEHOLDER_PREFIX = 'Reply to '
// The reply box's send button is an arrow icon titled "Reply", the same title
// as the post's own reply icon. Searching outward from the box finds the send
// button first, since the post's icon is outside the box's area.

/** The author's username in a post's address, such as `someone` in `/@someone/post/abc`. */
export function postAuthor(url: string): string | null {
  return /^\/@([^/]+)\/post\//.exec(new URL(url).pathname)?.[1] ?? null
}

/** An expression that evaluates to the reply box for `author`'s post, or null. */
function replyFieldExpression(author: string): string {
  return `(() => {
    const prefix = ${JSON.stringify(`${REPLY_PLACEHOLDER_PREFIX}${author}`)};
    return [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .find((field) => (field.getAttribute('aria-placeholder') ?? '').startsWith(prefix)) ?? null;
  })()`
}

/** Finds the reply box for the post that `url` links to, or null while it isn't on the page. */
export function findReplyField(page: Page, url: string): Promise<string | null> {
  const author = postAuthor(url)
  return author ? findElement(page, replyFieldExpression(author)) : Promise.resolve(null)
}

/**
 * The text in the reply box for the post that `url` links to, or null when
 * the box isn't on the page. It empties once Threads accepts the reply.
 */
export async function replyFieldText(page: Page, url: string): Promise<string | null> {
  const author = postAuthor(url)
  if (!author) return null
  return evaluate<string | null>(page, `(() => {
    const field = ${replyFieldExpression(author)};
    return field ? field.innerText.trim() : null;
  })()`)
}

/**
 * Finds the send button next to the reply box for the post that `url` links
 * to: the closest button around the box with an icon titled "Reply". Null
 * when there's none, or it's disabled.
 */
export function findSendButton(page: Page, url: string): Promise<string | null> {
  const author = postAuthor(url)
  if (!author) return Promise.resolve(null)
  return findElement(
    page,
    `(() => {
      ${PAGE_HELPERS}
      const field = ${replyFieldExpression(author)};
      if (!field) return null;
      for (let area = field.parentElement; area && area !== document.body; area = area.parentElement) {
        const button = iconButton(area, ${JSON.stringify([REPLY_TITLE])});
        if (button) {
          return button.disabled || button.getAttribute('aria-disabled') === 'true' ? null : button;
        }
      }
      return null;
    })()`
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

/** Whether `url` is an address on Threads. The page is untrusted, so links are checked. */
export function isThreadsUrl(url: string | null): url is string {
  if (!url) return false
  try {
    return new URL(url).origin === THREADS_URL
  } catch {
    return false
  }
}
