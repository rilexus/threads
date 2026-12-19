/** Types the assistant's IPC channels share between main and the renderer. */

import type { SearchResult } from './search'

/** The longest message main accepts from the renderer. */
export const MAX_AGENT_MESSAGE_LENGTH = 4_000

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

/** The assistant asks the person before it likes a post. */
export interface AgentConfirmRequest {
  /** Pass it back with the answer. */
  requestId: string
  action: 'like'
  /** The post's address. */
  url: string
  /** The post's text, when the assistant read it earlier, or null. */
  text: string | null
}

/** Posts a tool call found, sent as soon as they're found. */
export interface AgentPostsFound {
  /** The tool call that found them: the `id` of its `AgentActivity`. */
  activityId: string
  /** Posts this call hasn't sent before. */
  posts: SearchResult[]
}
