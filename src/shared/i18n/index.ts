import { de } from './de'
import { en, type Messages } from './en'
import { Language } from './languages'
import { ru } from './ru'

export * from './languages'
export type { Messages } from './en'

const messages: Record<Language, Messages> = {
  [Language.English]: en,
  [Language.German]: de,
  [Language.Russian]: ru
}

/** Returns the app's messages in `language`. */
export function getMessages(language: Language): Messages {
  return messages[language]
}

/** The language setting, and the language it resolves to. */
export interface LanguageState {
  /** The language the person chose, or null to follow the system. */
  setting: Language | null
  /** The language the app uses. */
  language: Language
}
