import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import {
  EventChannel,
  InvokeChannel,
  MAX_LLM_KEY_LENGTH,
  type EventPayload,
  type InvokeArgs,
  type InvokeResult
} from '../../shared/ipc'
import { isAppearance } from '../../shared/appearance'
import { isLanguage } from '../../shared/i18n'
import { isSearchFilter, isTimeRange, SearchFilter, TimeRange } from '../../shared/search'
import { isSearchSettings, MAX_SEARCH_NAME_LENGTH } from '../../shared/searches'
import { randomUUID } from 'node:crypto'
import {
  createSearch,
  deletePost,
  deleteSearch,
  getSearch,
  listPosts,
  listSearches,
  restorePost,
  toSearchResult,
  updateSearchSettings,
  type PostRow,
  listConversations
} from '../db'
import { isAutoReplySettings, isConversationId, MAX_AGENT_MESSAGE_LENGTH } from '../../shared/agent'
import {
  answerAssistant,
  askAssistant,
  openConversation,
  removeConversation,
  resetAssistant,
  stopAssistant
} from '../ai'
import { crawlThreadsInChrome, getAgentPage, openThreadsInChrome, stopSearch } from '../crawler'
import {
  getAppearance,
  getAutoReply,
  setAutoReply,
  getLanguageState,
  getLlmKeyState,
  setAppearance,
  setLanguageSetting,
  setLlmKey,
  t
} from '../settings'
import { buildAppMenu } from '../menu'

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

  handle(InvokeChannel.BrowserSearchThreads, (event, searchId, query, filter, period) => {
    if (typeof searchId !== 'string') throw new TypeError('Search ID must be a string')
    // Posts are saved under the search, so it must exist.
    if (!getSearch(searchId)) throw new Error(t().errors.searchMissing)
    if (typeof query !== 'string' || !query.trim()) {
      throw new TypeError('Search query must be a non-empty string')
    }
    if (!isSearchFilter(filter)) throw new TypeError(`Unknown search filter: ${String(filter)}`)
    if (!isTimeRange(period)) throw new TypeError(`Unknown time range: ${String(period)}`)
    // Send new posts to the window that started the crawl, while it's open.
    return crawlThreadsInChrome(searchId, query.trim(), filter, period, (posts) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send(EventChannel.SearchPostsFound, { searchId, posts })
      }
    })
  })

  handle(InvokeChannel.BrowserStopSearch, (_event, searchId) => {
    if (typeof searchId !== 'string') throw new TypeError('Search ID must be a string')
    stopSearch(searchId)
  })

  handle(InvokeChannel.SearchesList, () => listSearches())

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

  handle(InvokeChannel.SettingsGetLlmKey, () => getLlmKeyState())

  handle(InvokeChannel.SettingsGetAutoReply, () => getAutoReply())

  handle(InvokeChannel.SettingsSetAutoReply, (_event, settings) => {
    if (!isAutoReplySettings(settings)) throw new TypeError('Invalid auto-reply settings')
    setAutoReply({ enabled: settings.enabled, text: settings.text, vary: settings.vary })
  })

  handle(InvokeChannel.SettingsSetLlmKey, (_event, key) => {
    if (key === null) return setLlmKey(null)
    const trimmed = typeof key === 'string' ? key.trim() : ''
    if (!trimmed || trimmed.length > MAX_LLM_KEY_LENGTH) {
      throw new TypeError(`API key must be 1 to ${MAX_LLM_KEY_LENGTH} characters long`)
    }
    return setLlmKey(trimmed)
  })

  handle(InvokeChannel.AgentSend, (event, conversationId, message) => {
    if (!isConversationId(conversationId)) throw new TypeError('Invalid conversation ID')
    const text = typeof message === 'string' ? message.trim() : ''
    if (!text || text.length > MAX_AGENT_MESSAGE_LENGTH) {
      throw new TypeError(`Message must be 1 to ${MAX_AGENT_MESSAGE_LENGTH} characters long`)
    }
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window) throw new Error('The window is gone')
    return askAssistant(conversationId, text, {
      getPage: getAgentPage,
      onActivity: (activity) => send(window, EventChannel.AgentActivity, activity),
      onConfirm: (request) => send(window, EventChannel.AgentConfirm, request),
      onPosts: (activityId, posts) => send(window, EventChannel.AgentPostsFound, { activityId, posts }),
      onSaved: (summary) => send(window, EventChannel.AgentConversationSaved, summary)
    })
  })

  handle(InvokeChannel.AgentStop, () => stopAssistant())

  handle(InvokeChannel.AgentReset, () => resetAssistant())

  handle(InvokeChannel.AgentAnswer, (_event, requestId, allowed) => {
    if (typeof requestId !== 'string') throw new TypeError('Request ID must be a string')
    // Anything but an explicit true is a no.
    answerAssistant(requestId, allowed === true)
  })

  handle(InvokeChannel.AgentConversationsList, () => listConversations())

  handle(InvokeChannel.AgentConversationOpen, (_event, conversationId) => {
    if (!isConversationId(conversationId)) throw new TypeError('Invalid conversation ID')
    return openConversation(conversationId)
  })

  handle(InvokeChannel.AgentConversationDelete, (_event, conversationId) => {
    if (!isConversationId(conversationId)) throw new TypeError('Invalid conversation ID')
    removeConversation(conversationId)
  })

  handle(InvokeChannel.SearchesCreate, (_event, name) => {
    const trimmed = typeof name === 'string' ? name.trim() : ''
    if (!trimmed || trimmed.length > MAX_SEARCH_NAME_LENGTH) {
      throw new TypeError(
        `Search name must be 1 to ${MAX_SEARCH_NAME_LENGTH} characters long`
      )
    }
    return createSearch(trimmed, {
      query: '',
      filter: SearchFilter.Top,
      period: TimeRange.ThreeDays,
      preference: ''
    })
  })

  handle(InvokeChannel.PostsDelete, (_event, searchId, postId) => {
    if (typeof searchId !== 'string' || typeof postId !== 'string') {
      throw new TypeError('Search ID and post ID must be strings')
    }
    const row = deletePost(searchId, postId)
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
    return restorePost(row) ? toSearchResult(row) : null
  })

  handle(InvokeChannel.SearchesDelete, (_event, searchId) => {
    if (typeof searchId !== 'string') throw new TypeError('Search ID must be a string')
    // Both run before the crawl's next step, so it can't save posts for the
    // deleted search.
    stopSearch(searchId)
    deleteSearch(searchId)
  })

  handle(InvokeChannel.SearchesListPosts, (_event, searchId) => {
    if (typeof searchId !== 'string') throw new TypeError('Search ID must be a string')
    return listPosts(searchId)
  })

  handle(InvokeChannel.SearchesUpdateSettings, (_event, id, filters) => {
    if (typeof id !== 'string') throw new TypeError('Search ID must be a string')
    if (!isSearchSettings(filters)) throw new TypeError('Invalid search filters')
    updateSearchSettings(id, {
      query: filters.query,
      filter: filters.filter,
      period: filters.period,
      preference: filters.preference
    })
  })
}
