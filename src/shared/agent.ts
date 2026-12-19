/** Types the assistant's IPC channels share between main and the renderer. */

import type { SearchResult } from './search'

/** The longest message main accepts from the renderer. */
export const MAX_AGENT_MESSAGE_LENGTH = 4_000

/** The longest reply Threads accepts, in characters. */
export const MAX_REPLY_LENGTH = 500

/** Whether the assistant replies to every post it finds, and with what. */
export interface AutoReplySettings {
  /** Only takes effect with a reply text. */
  enabled: boolean
  /** The reply to post, at most MAX_REPLY_LENGTH characters. */
  text: string
  /** Whether to reword the text a little for each post, keeping its details. */
  vary: boolean
}

/** Whether `value` is valid auto-reply settings. */
export function isAutoReplySettings(value: unknown): value is AutoReplySettings {
  const settings = value as Partial<AutoReplySettings> | null
  return (
    typeof settings === 'object' &&
    settings !== null &&
    typeof settings.enabled === 'boolean' &&
    typeof settings.vary === 'boolean' &&
    typeof settings.text === 'string' &&
    settings.text.length <= MAX_REPLY_LENGTH
  )
}

/** Where a tool call stands. */
export type AgentActivityStatus =
  | 'running'
  | 'done'
  | 'failed'
  /** The person chose not to allow the action. */
  | 'declined'

/** One tool call the assistant makes, reported when it starts and when it ends. */
export interface AgentActivity {
  /** Identifies the call across its updates. */
  id: string
  /** The tool's name, such as `threads_search`. */
  tool: string
  /** The arguments the model passed. Strings only reach the screen as text. */
  input: Record<string, unknown>
  status: AgentActivityStatus
  /** Why the call failed, when `status` is `failed`. */
  error?: string
}

/** What the assistant asks permission for. */
export type AgentConfirmAction = 'like' | 'reply'

/** The assistant asks the person before it likes or replies to a post. */
export interface AgentConfirmRequest {
  /** Pass it back with the answer. */
  requestId: string
  action: AgentConfirmAction
  /** The post's address. */
  url: string
  /** The post's text, when the assistant read it earlier, or null. */
  text: string | null
  /** The reply the assistant wants to post, when `action` is `reply`. */
  reply?: string
}

/** Posts a tool call found, sent as soon as they're found. */
export interface AgentPostsFound {
  /** The tool call that found them: the `id` of its `AgentActivity`. */
  activityId: string
  /** Posts this call hasn't sent before. */
  posts: SearchResult[]
}

/** The longest conversation ID main accepts. The renderer makes the IDs. */
export const MAX_CONVERSATION_ID_LENGTH = 64

/** Whether `value` can be a conversation ID: letters, digits, and dashes. */
export function isConversationId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_CONVERSATION_ID_LENGTH &&
    /^[\w-]+$/.test(value)
  )
}

/** One entry in a conversation as the screen shows it, in the order it happened. */
export type ConversationItem =
  | { kind: 'user'; id: string; text: string }
  | { kind: 'reply'; id: string; text: string }
  /** The reply failed, with the reason, or was stopped, with a null reason. */
  | { kind: 'error'; id: string; reason: string | null }
  | (AgentActivity & {
      kind: 'activity'
      /** Posts the call found so far, in the order they were found. */
      posts: SearchResult[]
    })
  | {
      kind: 'confirm'
      /** The request ID of the question. */
      id: string
      action: AgentConfirmAction
      url: string
      text: string | null
      /** The reply the assistant wants to post, when `action` is `reply`. */
      reply?: string
      /** The person's answer, or null while the question is open. */
      allowed: boolean | null
    }

/** A saved conversation, as the list of conversations shows it. */
export interface ConversationSummary {
  id: string
  /** The start of the conversation's first message. */
  title: string
  /** When the conversation last changed, as an ISO 8601 string. */
  updatedAt: string
}

/** A saved conversation with everything the screen shows. */
export interface Conversation extends ConversationSummary {
  items: ConversationItem[]
}
