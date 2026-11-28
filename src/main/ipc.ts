import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import {
  EventChannel,
  InvokeChannel,
  type EventPayload,
  type InvokeArgs,
  type InvokeResult
} from '../shared/ipc'
import { isAppearance } from '../shared/appearance'
import { isLanguage } from '../shared/i18n'
import { isSearchFilter, isTimeRange, SearchFilter, TimeRange } from '../shared/search'
import { isThreadFilters, MAX_THREAD_NAME_LENGTH } from '../shared/threads'
import { randomUUID } from 'node:crypto'
import {
  createThread,
  deletePost,
  deleteThread,
  getThread,
  listPosts,
  listThreads,
  restorePost,
  updateThreadFilters,
  type PostRow
} from './db'
import { crawlThreadsInChrome, openThreadsInChrome, stopSearch } from './chrome'
import { getLanguageState, setLanguageSetting, t } from './language'
import { getAppearance, setAppearance } from './appearance'
import { buildAppMenu } from './menu'

type Handler<C extends InvokeChannel> = (
  event: IpcMainInvokeEvent,
  ...args: InvokeArgs<C>
) => InvokeResult<C> | Promise<InvokeResult<C>>

/** Registers a typed handler for a request channel. */
function handle<C extends InvokeChannel>(channel: C, handler: Handler<C>): void {
  ipcMain.handle(channel, (event, ...args) => handler(event, ...(args as InvokeArgs<C>)))
}

/** Sends a typed event to one window's renderer. */
export function send<C extends EventChannel>(
  window: BrowserWindow,
  channel: C,
  payload: EventPayload<C>
): void {
  if (!window.isDestroyed()) window.webContents.send(channel, payload)
}

// Posts deleted this session, by undo token, so PostsRestore can put them back.
const deletedPosts = new Map<string, PostRow>()

/** Registers every request handler. Call once, after the app is ready. */
export function registerIpcHandlers(): void {
  handle(InvokeChannel.AppGetInfo, () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform
  }))

  handle(InvokeChannel.WindowSetTitle, (event, title) => {
    // Values from the renderer are untrusted, so check them at runtime.
    if (typeof title !== 'string') throw new TypeError('Title must be a string')
    BrowserWindow.fromWebContents(event.sender)?.setTitle(title)
  })

  handle(InvokeChannel.BrowserOpenThreads, () => openThreadsInChrome())

  handle(InvokeChannel.BrowserSearchThreads, (event, threadId, query, filter, period) => {
    if (typeof threadId !== 'string') throw new TypeError('Thread ID must be a string')
    // Posts are saved under the thread, so it must exist.
    if (!getThread(threadId)) throw new Error(t().errors.threadMissing)
    if (typeof query !== 'string' || !query.trim()) {
      throw new TypeError('Search query must be a non-empty string')
    }
    if (!isSearchFilter(filter)) throw new TypeError(`Unknown search filter: ${String(filter)}`)
    if (!isTimeRange(period)) throw new TypeError(`Unknown time range: ${String(period)}`)
    // Send new posts to the window that started the crawl, while it's open.
    return crawlThreadsInChrome(threadId, query.trim(), filter, period, (posts) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send(EventChannel.SearchPostsFound, { threadId, posts })
      }
    })
  })

  handle(InvokeChannel.BrowserStopSearch, (_event, threadId) => {
    if (typeof threadId !== 'string') throw new TypeError('Thread ID must be a string')
    stopSearch(threadId)
  })

  handle(InvokeChannel.ThreadsList, () => listThreads())

  handle(InvokeChannel.SettingsGetLanguage, () => getLanguageState())

  handle(InvokeChannel.SettingsSetLanguage, (_event, setting) => {
    if (setting !== null && !isLanguage(setting)) {
      throw new TypeError(`Unknown language: ${String(setting)}`)
    }
    const state = setLanguageSetting(setting)
    // The menu's own labels are in the app's language too.
    buildAppMenu()
    return state
  })

  handle(InvokeChannel.SettingsGetAppearance, () => getAppearance())

  handle(InvokeChannel.SettingsSetAppearance, (_event, appearance) => {
    if (!isAppearance(appearance)) {
      throw new TypeError(`Unknown appearance: ${String(appearance)}`)
    }
    return setAppearance(appearance)
  })

  handle(InvokeChannel.ThreadsCreate, (_event, name) => {
    const trimmed = typeof name === 'string' ? name.trim() : ''
    if (!trimmed || trimmed.length > MAX_THREAD_NAME_LENGTH) {
      throw new TypeError(
        `Thread name must be 1 to ${MAX_THREAD_NAME_LENGTH} characters long`
      )
    }
    return createThread(trimmed, {
      query: '',
      filter: SearchFilter.Top,
      period: TimeRange.ThreeDays
    })
  })

  handle(InvokeChannel.PostsDelete, (_event, threadId, postId) => {
    if (typeof threadId !== 'string' || typeof postId !== 'string') {
      throw new TypeError('Thread ID and post ID must be strings')
    }
    const row = deletePost(threadId, postId)
    if (!row) return null
    const token = randomUUID()
    deletedPosts.set(token, row)
    return token
  })

  handle(InvokeChannel.PostsRestore, (_event, token) => {
    if (typeof token !== 'string') throw new TypeError('Undo token must be a string')
    const row = deletedPosts.get(token)
    if (!row) return null
    deletedPosts.delete(token)
    return restorePost(row)
      ? { id: row.post_key, text: row.text, url: row.url, publishedAt: row.published_at }
      : null
  })

  handle(InvokeChannel.ThreadsDelete, (_event, threadId) => {
    if (typeof threadId !== 'string') throw new TypeError('Thread ID must be a string')
    // Both run before the crawl's next step, so it can't save posts for the
    // deleted thread.
    stopSearch(threadId)
    deleteThread(threadId)
  })

  handle(InvokeChannel.ThreadsListPosts, (_event, threadId) => {
    if (typeof threadId !== 'string') throw new TypeError('Thread ID must be a string')
    return listPosts(threadId)
  })

  handle(InvokeChannel.ThreadsUpdateFilters, (_event, id, filters) => {
    if (typeof id !== 'string') throw new TypeError('Thread ID must be a string')
    if (!isThreadFilters(filters)) throw new TypeError('Invalid thread filters')
    updateThreadFilters(id, {
      query: filters.query,
      filter: filters.filter,
      period: filters.period
    })
  })
}
