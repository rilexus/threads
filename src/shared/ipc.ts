/**
 * The IPC contract between the main and renderer processes.
 *
 * To add a channel, add its name to `InvokeChannel` (requests) or
 * `EventChannel` (events) and declare its types in the matching contract
 * below. Then handle it in `src/main/ipc/ipc.ts` or send it from main. Always
 * refer to channels through these constants, never by their string.
 */

import type { CrawlSummary, PostsFound, SearchFilter, SearchResult, TimeRange } from './search'
import type {
  AgentActivity,
  AgentConfirmRequest,
  AgentPostsFound,
  AutoReplySettings,
  Conversation,
  ConversationSummary
} from './agent'
import type { Appearance } from './appearance'
import type { Language, LanguageState } from './i18n'
import type { SearchSettings, SearchRecord } from './searches'

/** Requests the renderer sends to main. */
export const InvokeChannel = {
  AppGetInfo: 'app:get-info',
  WindowSetTitle: 'window:set-title',
  BrowserOpenThreads: 'browser:open-threads',
  BrowserSearchThreads: 'browser:search-threads',
  BrowserStopSearch: 'browser:stop-search',
  SearchesList: 'searches:list',
  SearchesCreate: 'searches:create',
  SearchesUpdateSettings: 'searches:update-settings',
  SearchesDelete: 'searches:delete',
  SearchesListPosts: 'searches:list-posts',
  PostsDelete: 'posts:delete',
  PostsRestore: 'posts:restore',
  SettingsGetLanguage: 'settings:get-language',
  SettingsSetLanguage: 'settings:set-language',
  SettingsGetAppearance: 'settings:get-appearance',
  SettingsSetAppearance: 'settings:set-appearance',
  SettingsGetLlmKey: 'settings:get-llm-key',
  SettingsSetLlmKey: 'settings:set-llm-key',
  SettingsGetAutoReply: 'settings:get-auto-reply',
  SettingsSetAutoReply: 'settings:set-auto-reply',
  AgentSend: 'agent:send',
  AgentStop: 'agent:stop',
  AgentReset: 'agent:reset',
  AgentAnswer: 'agent:answer',
  AgentConversationsList: 'agent:conversations-list',
  AgentConversationOpen: 'agent:conversation-open',
  AgentConversationDelete: 'agent:conversation-delete'
} as const

/** Events main pushes to the renderer. */
export const EventChannel = {
  WindowFocusChanged: 'window:focus-changed',
  SearchPostsFound: 'search:posts-found',
  /** The person chose Settings in the app menu. */
  MenuOpenSettings: 'menu:open-settings',
  /** The person chose View > Toggle Sidebar. */
  MenuToggleSidebar: 'menu:toggle-sidebar',
  /** The assistant started or finished a tool call. */
  AgentActivity: 'agent:activity',
  /** The assistant asks the person to allow an action. Answer with AgentAnswer. */
  AgentConfirm: 'agent:confirm',
  /** A tool call of the assistant found posts. */
  AgentPostsFound: 'agent:posts-found',
  /** Main saved a conversation of the assistant. */
  AgentConversationSaved: 'agent:conversation-saved'
} as const

export type InvokeChannel = (typeof InvokeChannel)[keyof typeof InvokeChannel]
export type EventChannel = (typeof EventChannel)[keyof typeof EventChannel]

export interface AppInfo {
  name: string
  version: string
  platform: NodeJS.Platform
}

/** Whether an LLM API key is saved. Main never sends the key itself. */
export interface LlmKeyState {
  saved: boolean
}

/** The longest LLM API key main accepts. */
export const MAX_LLM_KEY_LENGTH = 512

/** Arguments and result of each request. */
export interface InvokeContract {
  [InvokeChannel.AppGetInfo]: { args: []; result: AppInfo }
  [InvokeChannel.WindowSetTitle]: { args: [title: string]; result: void }
  [InvokeChannel.BrowserOpenThreads]: { args: []; result: void }
  [InvokeChannel.BrowserSearchThreads]: {
    args: [searchId: string, query: string, filter: SearchFilter, period: TimeRange]
    /** Resolves once the crawl is stopped. Posts arrive as SearchPostsFound events. */
    result: CrawlSummary
  }
  [InvokeChannel.BrowserStopSearch]: { args: [searchId: string]; result: void }
  [InvokeChannel.SearchesList]: { args: []; result: SearchRecord[] }
  /** Returns the existing search when one has this name, ignoring case. */
  [InvokeChannel.SearchesCreate]: { args: [name: string]; result: SearchRecord }
  /** Returns a token for PostsRestore, or null when the search has no such post. */
  [InvokeChannel.PostsDelete]: {
    args: [searchId: string, postId: string]
    result: string | null
  }
  /** Returns the restored post, or null when it can't be restored. */
  [InvokeChannel.PostsRestore]: { args: [undoToken: string]; result: SearchResult | null }
  [InvokeChannel.SettingsGetLanguage]: { args: []; result: LanguageState }
  /** Pass null to follow the system language. */
  [InvokeChannel.SettingsSetLanguage]: {
    args: [setting: Language | null]
    result: LanguageState
  }
  [InvokeChannel.SettingsGetAppearance]: { args: []; result: Appearance }
  /** Returns the saved appearance. */
  [InvokeChannel.SettingsSetAppearance]: { args: [appearance: Appearance]; result: Appearance }
  [InvokeChannel.SettingsGetLlmKey]: { args: []; result: LlmKeyState }
  /** Saves the key, encrypted. Pass null to remove it. */
  [InvokeChannel.SettingsSetLlmKey]: { args: [key: string | null]; result: LlmKeyState }
  [InvokeChannel.SettingsGetAutoReply]: { args: []; result: AutoReplySettings }
  /** Saves whether the assistant replies to every post it finds, and the reply. */
  [InvokeChannel.SettingsSetAutoReply]: { args: [settings: AutoReplySettings]; result: void }
  /** Stops the search's crawl, if one is running, and deletes it with its posts. */
  [InvokeChannel.SearchesDelete]: { args: [searchId: string]; result: void }
  [InvokeChannel.SearchesListPosts]: { args: [searchId: string]; result: SearchResult[] }
  [InvokeChannel.SearchesUpdateSettings]: {
    args: [id: string, filters: SearchSettings]
    result: void
  }
  /**
   * Sends a message to the assistant in a conversation, which starts when the
   * ID is new. Resolves with its reply once it's done, which can take many
   * tool calls. Tool calls arrive as AgentActivity events.
   */
  [InvokeChannel.AgentSend]: { args: [conversationId: string, message: string]; result: string }
  /** Stops the assistant's current reply, if one is running. */
  [InvokeChannel.AgentStop]: { args: []; result: void }
  /** Stops the assistant and leaves the conversation, which stays saved. */
  [InvokeChannel.AgentReset]: { args: []; result: void }
  /** Answers an AgentConfirm event. */
  [InvokeChannel.AgentAnswer]: { args: [requestId: string, allowed: boolean]; result: void }
  /** Returns the saved conversations, most recently changed first. */
  [InvokeChannel.AgentConversationsList]: { args: []; result: ConversationSummary[] }
  /**
   * Stops the current reply and makes this conversation the current one.
   * Returns null when there's no such conversation.
   */
  [InvokeChannel.AgentConversationOpen]: { args: [conversationId: string]; result: Conversation | null }
  /** Deletes a conversation, stopping its reply when it's the current one. */
  [InvokeChannel.AgentConversationDelete]: { args: [conversationId: string]; result: void }
}

/** Payload of each event. */
export interface EventContract {
  [EventChannel.WindowFocusChanged]: { focused: boolean }
  [EventChannel.SearchPostsFound]: PostsFound
  [EventChannel.MenuOpenSettings]: void
  [EventChannel.MenuToggleSidebar]: void
  [EventChannel.AgentActivity]: AgentActivity
  [EventChannel.AgentConfirm]: AgentConfirmRequest
  [EventChannel.AgentPostsFound]: AgentPostsFound
  [EventChannel.AgentConversationSaved]: ConversationSummary
}

export type InvokeArgs<C extends InvokeChannel> = InvokeContract[C]['args']
export type InvokeResult<C extends InvokeChannel> = InvokeContract[C]['result']
export type EventPayload<C extends EventChannel> = EventContract[C]

// The preload script checks channels against these lists at runtime, so the
// renderer can't reach channels outside the contract.
export const invokeChannels: readonly InvokeChannel[] = Object.values(InvokeChannel)
export const eventChannels: readonly EventChannel[] = Object.values(EventChannel)
