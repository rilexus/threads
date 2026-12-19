import type { AutoReplySettings } from '../../shared/agent'
import { getSetting, setSetting } from '../db'

const ENABLED_KEY = 'autoReplyEnabled'
const TEXT_KEY = 'autoReplyText'
const VARY_KEY = 'autoReplyVary'

/** Returns the saved auto-reply settings. Off, with no text, when none are saved. */
export function getAutoReply(): AutoReplySettings {
  return {
    enabled: getSetting(ENABLED_KEY) === 'true',
    text: getSetting(TEXT_KEY) ?? '',
    vary: getSetting(VARY_KEY) === 'true'
  }
}

/**
 * Returns the reply to post to every post the assistant finds, and whether
 * to reword it for each post, or null when auto reply is off or has no text.
 */
export function getActiveAutoReply(): { text: string; vary: boolean } | null {
  const { enabled, text, vary } = getAutoReply()
  return enabled && text.trim() ? { text: text.trim(), vary } : null
}

/** Saves the auto-reply settings. */
export function setAutoReply({ enabled, text, vary }: AutoReplySettings): void {
  setSetting(ENABLED_KEY, enabled ? 'true' : null)
  setSetting(TEXT_KEY, text || null)
  setSetting(VARY_KEY, vary ? 'true' : null)
}
