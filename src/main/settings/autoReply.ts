import type { AutoReplySettings } from '../../shared/agent'
import { getSetting, setSetting } from '../db'

const ENABLED_KEY = 'autoReplyEnabled'
const TEXT_KEY = 'autoReplyText'

/** Returns the saved auto-reply settings. Off, with no text, when none are saved. */
export function getAutoReply(): AutoReplySettings {
  return { enabled: getSetting(ENABLED_KEY) === 'true', text: getSetting(TEXT_KEY) ?? '' }
}

/**
 * Returns the reply to post to every post the assistant finds, or null when
 * auto reply is off or has no text.
 */
export function getActiveAutoReply(): string | null {
  const { enabled, text } = getAutoReply()
  return enabled && text.trim() ? text.trim() : null
}

/** Saves the auto-reply settings. */
export function setAutoReply({ enabled, text }: AutoReplySettings): void {
  setSetting(ENABLED_KEY, enabled ? 'true' : null)
  setSetting(TEXT_KEY, text || null)
}
